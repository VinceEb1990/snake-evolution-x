const ROOM_CODE_LENGTH = 4;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_PATTERN = '[A-HJ-NP-Z2-9]{4}';
const ROOM_CODE_ATTEMPTS = 10;
const GRID_SIZE = 20;
const ARENAS = ['square', 'hex', 'oct', 'pit', 'maze'];
const MAX_MINUTES = 15;
const DEFAULT_SETTINGS = { minutes: 5, arena: 'square', speed: 5 };
// Alarms and storage writes both count towards the Cloudflare quota, so a running game is only
// saved every few steps. After a restart it resumes from at most this many steps earlier.
const SAVE_EVERY_TICKS = 10;
const RECONNECT_GRACE_MS = 20_000;
const WAITING_EXPIRY_MS = 15 * 60_000;
const RESULT_EXPIRY_MS = 5 * 60_000;
const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function response(body, status, origin) {
  return new Response(body, {
    status,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return allowed.includes(origin) ? origin : null;
}

function randomRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return [...bytes].map((byte) => ROOM_CODE_CHARS[byte % ROOM_CODE_CHARS.length]).join('');
}

function integerBetween(value, min, max, fallback) {
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

function roomSettings(input) {
  return {
    minutes: integerBetween(input?.minutes, 1, MAX_MINUTES, DEFAULT_SETTINGS.minutes),
    arena: ARENAS.includes(input?.arena) ? input.arena : DEFAULT_SETTINGS.arena,
    speed: integerBetween(input?.speed, 1, 9, DEFAULT_SETTINGS.speed),
  };
}

// Speed levels and arenas match the single-player game in snake_x_audio.html.
function stepMs(game) {
  return Math.max(65, 290 - (game.speed ?? DEFAULT_SETTINGS.speed) * 24);
}

function durationMs(game) {
  return (game.minutes ?? DEFAULT_SETTINGS.minutes) * 60_000;
}

function polygon(sides) {
  const turn = sides === 6 ? Math.PI / 6 : Math.PI / 8;
  return Array.from({ length: sides }, (_, index) => {
    const angle = index * 2 * Math.PI / sides - Math.PI / 2 + turn;
    return [9.5 + Math.cos(angle) * 10.6, 9.5 + Math.sin(angle) * 10.6];
  });
}

function inside(x, y, vertices) {
  let result = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i, i += 1) {
    const [ax, ay] = vertices[i];
    const [bx, by] = vertices[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) result = !result;
  }
  return result;
}

const between = (value, min, max) => value >= min && value <= max;
const HEXAGON = polygon(6);
const OCTAGON = polygon(8);
const WALL_RULES = {
  square: () => false,
  hex: (x, y) => !inside(x, y, HEXAGON),
  oct: (x, y) => !inside(x, y, OCTAGON),
  pit: (x, y) => between(x, 8, 11) && between(y, 8, 11),
  maze: (x, y) => (
    ((x === 5 || x === 14) && between(y, 4, 15) && !between(y, 9, 10))
    || ((y === 5 || y === 14) && between(x, 5, 14) && !between(x, 9, 10))
  ),
};
const WALLS = Object.fromEntries(ARENAS.map((arena) => {
  const cells = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (WALL_RULES[arena](x, y)) cells.push({ x, y });
    }
  }
  return [arena, cells];
}));

function wallsOf(game) {
  return WALLS[game.arena] || WALLS.square;
}

function freshGame(code, settings) {
  return {
    code,
    ...settings,
    status: 'waiting',
    players: [],
    food: null,
    tick: 0,
    createdAt: Date.now(),
    startedAt: null,
    endsAt: null,
    winnerId: null,
    endReason: null,
  };
}

function wrap(value) {
  return (value + GRID_SIZE) % GRID_SIZE;
}

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

function occupied(game) {
  return [...wallsOf(game), ...game.players.flatMap((player) => player.snake || [])];
}

function spawnFood(game) {
  const taken = new Set(occupied(game).map((cell) => `${cell.x},${cell.y}`));
  const free = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (!taken.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(Math.random() * free.length)];
}

function publicState(game) {
  return {
    status: game.status,
    tick: game.tick,
    players: game.players.map(({ id, name, score, snake, direction, connected }) => ({
      id,
      name,
      score,
      snake,
      direction,
      connected,
    })),
    food: game.food,
    remainingMs: game.endsAt ? Math.max(0, game.endsAt - Date.now()) : durationMs(game),
    winnerId: game.winnerId,
    endReason: game.endReason,
  };
}

export class GameRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.game = null;
    this.ready = ctx.blockConcurrencyWhile(async () => {
      this.game = await ctx.storage.get('game') || null;
    });
  }

  async fetch(request) {
    await this.ready;
    const code = new URL(request.url).pathname.split('/').pop() || '';
    if (request.method === 'POST') return this.create(code, await request.json());
    if (request.headers.get('Upgrade') !== 'websocket' || request.method !== 'GET') {
      return new Response('WebSocket upgrade required', { status: 426 });
    }
    const pair = new WebSocketPair();
    if (!this.game) {
      pair[1].accept();
      pair[1].close(1008, 'Room not found');
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ playerId: null, connectionId: crypto.randomUUID() });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  // Short codes can repeat, so a code stays taken until its room has expired.
  async create(code, settings) {
    if (this.game) return new Response('Room code in use', { status: 409 });
    this.game = freshGame(code, settings);
    await this.save();
    await this.schedule(WAITING_EXPIRY_MS);
    return new Response(null, { status: 201 });
  }

  async webSocketMessage(socket, message) {
    await this.ready;
    if (typeof message !== 'string' || message.length > 1024) {
      socket.close(1009, 'Message too large');
      return;
    }

    let data;
    try {
      data = JSON.parse(message);
    } catch {
      socket.close(1003, 'Invalid message');
      return;
    }

    const attachment = socket.deserializeAttachment();
    if (data.type === 'join') {
      await this.join(socket, attachment, data);
      return;
    }
    if (!attachment?.playerId || !this.game) {
      socket.close(1008, 'Join this room first');
      return;
    }

    const player = this.game.players.find((item) => item.id === attachment.playerId);
    if (!player || player.connectionId !== attachment.connectionId) return;
    if (data.type === 'direction') this.setDirection(player, data.direction);
  }

  async join(socket, attachment, data) {
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(data.playerId || '')) {
      socket.close(1008, 'Invalid player id');
      return;
    }
    if (!this.game) {
      socket.close(1011, 'Room state unavailable');
      return;
    }
    if (this.game.status !== 'waiting' && this.game.status !== 'running') {
      socket.send(JSON.stringify({ type: 'error', message: 'Diese Runde ist bereits beendet.' }));
      socket.close(1008, 'Room finished');
      return;
    }

    let player = this.game.players.find((item) => item.id === data.playerId);
    if (!player && this.game.players.length >= 2) {
      socket.send(JSON.stringify({ type: 'error', message: 'Dieser Raum ist bereits voll.' }));
      socket.close(1008, 'Room full');
      return;
    }

    const connectionId = crypto.randomUUID();
    if (player?.connectionId) {
      for (const oldSocket of this.ctx.getWebSockets()) {
        const old = oldSocket.deserializeAttachment();
        if (old?.playerId === player.id && old.connectionId === player.connectionId) {
          oldSocket.close(1000, 'Reconnected on another device');
        }
      }
    }

    socket.serializeAttachment({ playerId: data.playerId, connectionId });
    if (!player) {
      player = {
        id: data.playerId,
        name: String(data.name || 'Spieler').trim().slice(0, 18) || 'Spieler',
        score: 0,
        snake: [],
        direction: null,
        nextDirection: null,
        connected: true,
        connectionId,
        disconnectedAt: null,
      };
      this.game.players.push(player);
    } else {
      player.name = String(data.name || player.name).trim().slice(0, 18) || 'Spieler';
      player.connected = true;
      player.connectionId = connectionId;
      player.disconnectedAt = null;
    }

    if (this.game.status === 'waiting' && this.game.players.length === 2) {
      this.startGame();
    }
    await this.save();
    socket.send(JSON.stringify({
      type: 'room',
      minutes: this.game.minutes,
      arena: this.game.arena,
      speed: this.game.speed,
      walls: wallsOf(this.game),
    }));
    this.broadcast();
    if (this.game.status === 'running') await this.schedule(stepMs(this.game));
    else await this.schedule(WAITING_EXPIRY_MS);
  }

  startGame() {
    const [first, second] = this.game.players;
    // Row 10 would lead both snakes straight into the hole of the "pit" arena.
    const [firstRow, secondRow] = this.game.arena === 'pit' ? [5, 14] : [10, 10];
    first.snake = [3, 2, 1].map((x) => ({ x, y: firstRow }));
    first.direction = first.nextDirection = 'right';
    second.snake = [16, 17, 18].map((x) => ({ x, y: secondRow }));
    second.direction = second.nextDirection = 'left';
    this.game.status = 'running';
    this.game.startedAt = Date.now();
    this.game.endsAt = this.game.startedAt + durationMs(this.game);
    this.game.players.forEach((player) => {
      player.score = 0;
      // Whoever is away sharing the code gets the full grace period from the start of the game.
      if (!player.connected) player.disconnectedAt = this.game.startedAt;
    });
    this.game.food = spawnFood(this.game);
    this.game.tick = 0;
  }

  setDirection(player, name) {
    const next = DIRECTIONS[name];
    if (!next || !player.direction) return;
    const current = DIRECTIONS[player.direction];
    if (next.x === -current.x && next.y === -current.y) return;
    player.nextDirection = name;
  }

  async webSocketClose(socket) {
    await this.ready;
    const attachment = socket.deserializeAttachment();
    const player = this.game?.players.find((item) => item.id === attachment?.playerId);
    if (!player || player.connectionId !== attachment.connectionId) return;
    player.connected = false;
    player.disconnectedAt = Date.now();
    await this.save();
    this.broadcast();
    if (this.game.status === 'running') await this.schedule(stepMs(this.game));
  }

  async webSocketError(socket) {
    await this.webSocketClose(socket);
  }

  async alarm() {
    await this.ready;
    if (!this.game) return;
    const now = Date.now();

    if (this.game.status === 'waiting') {
      if (now - this.game.createdAt >= WAITING_EXPIRY_MS) await this.expire();
      else await this.schedule(WAITING_EXPIRY_MS - (now - this.game.createdAt));
      return;
    }
    if (this.game.status === 'finished') {
      if (now - this.game.finishedAt >= RESULT_EXPIRY_MS) await this.expire();
      else await this.schedule(RESULT_EXPIRY_MS - (now - this.game.finishedAt));
      return;
    }

    const disconnected = this.game.players.find((player) => (
      !player.connected && player.disconnectedAt && now - player.disconnectedAt >= RECONNECT_GRACE_MS
    ));
    if (disconnected) {
      this.finish(this.game.players.find((player) => player.id !== disconnected.id)?.id || null, 'disconnect');
    } else if (now >= this.game.endsAt) {
      const [first, second] = this.game.players;
      this.finish(
        first.score === second.score ? null : first.score > second.score ? first.id : second.id,
        'time',
      );
    } else {
      this.step();
    }

    if (this.game.status === 'finished' || this.game.tick % SAVE_EVERY_TICKS === 0) await this.save();
    this.broadcast();
    await this.schedule(this.game.status === 'finished' ? RESULT_EXPIRY_MS : stepMs(this.game));
  }

  step() {
    if (this.game.status !== 'running') return;
    this.game.tick += 1;
    const moves = this.game.players.map((player) => {
      player.direction = player.nextDirection || player.direction;
      const vector = DIRECTIONS[player.direction];
      return {
        player,
        head: {
          x: wrap(player.snake[0].x + vector.x),
          y: wrap(player.snake[0].y + vector.y),
        },
      };
    });

    const walls = wallsOf(this.game);
    const dead = moves.filter(({ player, head }) => (
      walls.some((cell) => sameCell(cell, head)) || player.snake.slice(
        0,
        this.game.food && sameCell(head, this.game.food) ? player.snake.length : -1,
      ).some((cell) => sameCell(cell, head))
    ));
    if (dead.length) {
      const deadIds = new Set(dead.map(({ player }) => player.id));
      const survivors = this.game.players.filter((player) => !deadIds.has(player.id));
      this.finish(survivors.length === 1 ? survivors[0].id : null, 'crash');
      return;
    }

    const foodClaims = moves.filter(({ head }) => this.game.food && sameCell(head, this.game.food));
    for (const { player, head } of moves) {
      player.snake.unshift(head);
      if (foodClaims.some((claim) => claim.player.id === player.id)) player.score += 1;
      else player.snake.pop();
    }
    if (foodClaims.length) {
      this.game.food = spawnFood(this.game);
      if (!this.game.food) this.finish(null, 'board-full');
    }
  }

  finish(winnerId, reason) {
    this.game.status = 'finished';
    this.game.winnerId = winnerId;
    this.game.endReason = reason;
    this.game.finishedAt = Date.now();
  }

  async save() {
    if (this.game) await this.ctx.storage.put('game', this.game);
  }

  async schedule(delay) {
    await this.ctx.storage.setAlarm(Date.now() + Math.max(10, delay));
  }

  async expire() {
    for (const socket of this.ctx.getWebSockets()) socket.close(1000, 'Room expired');
    await this.ctx.storage.deleteAll();
    this.game = null;
  }

  broadcast() {
    if (!this.game) return;
    const message = JSON.stringify({ type: 'state', state: publicState(this.game) });
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message);
      } catch {
        const attachment = socket.deserializeAttachment();
        const player = this.game.players.find((item) => item.id === attachment?.playerId);
        if (player?.connectionId === attachment?.connectionId) {
          player.connected = false;
          player.disconnectedAt = Date.now();
        }
      }
    }
  }
}

export default {
  async fetch(request, env) {
    const origin = allowedOrigin(request, env);
    if (!origin) return new Response('Origin not allowed', { status: 403 });
    if (request.method === 'OPTIONS') return response(null, 204, origin);

    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/api/rooms') {
      const settings = roomSettings(await request.json().catch(() => null));
      for (let attempt = 0; attempt < ROOM_CODE_ATTEMPTS; attempt += 1) {
        const code = randomRoomCode();
        const room = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(code));
        const created = await room.fetch(`https://room/${code}`, {
          method: 'POST',
          body: JSON.stringify(settings),
        });
        if (created.ok) return response(JSON.stringify({ code }), 201, origin);
      }
      return response(JSON.stringify({ error: 'No free room code' }), 503, origin);
    }

    const match = url.pathname.match(new RegExp(`^/room/(${ROOM_CODE_PATTERN})$`));
    if (request.method === 'GET' && match && request.headers.get('Upgrade') === 'websocket') {
      const id = env.GAME_ROOMS.idFromName(match[1]);
      return env.GAME_ROOMS.get(id).fetch(request);
    }
    return response(JSON.stringify({ error: 'Not found' }), 404, origin);
  },
};
