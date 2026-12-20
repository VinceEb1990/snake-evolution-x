const ROOM_CODE_LENGTH = 8;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GRID_SIZE = 20;
const STEP_MS = 150;
const MATCH_DURATION_MS = 60_000;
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

function freshGame(code) {
  return {
    code,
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
  return game.players.flatMap((player) => player.snake || []);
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
    remainingMs: game.endsAt ? Math.max(0, game.endsAt - Date.now()) : MATCH_DURATION_MS,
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
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket' || request.method !== 'GET') {
      return new Response('WebSocket upgrade required', { status: 426 });
    }
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(url.pathname.split('/').pop() || '')) {
      return new Response('Invalid room code', { status: 400 });
    }
    if (!this.game) {
      this.game = freshGame(url.pathname.split('/').pop());
      await this.save();
    }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ playerId: null, connectionId: crypto.randomUUID() });
    return new Response(null, { status: 101, webSocket: pair[0] });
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
    this.broadcast();
    if (this.game.status === 'running') await this.schedule(STEP_MS);
    else await this.schedule(WAITING_EXPIRY_MS);
  }

  startGame() {
    const [first, second] = this.game.players;
    first.snake = [{ x: 3, y: 10 }, { x: 2, y: 10 }, { x: 1, y: 10 }];
    first.direction = first.nextDirection = 'right';
    second.snake = [{ x: 16, y: 10 }, { x: 17, y: 10 }, { x: 18, y: 10 }];
    second.direction = second.nextDirection = 'left';
    this.game.players.forEach((player) => { player.score = 0; });
    this.game.status = 'running';
    this.game.startedAt = Date.now();
    this.game.endsAt = this.game.startedAt + MATCH_DURATION_MS;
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
    if (this.game.status === 'running') await this.schedule(STEP_MS);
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

    await this.save();
    this.broadcast();
    await this.schedule(this.game.status === 'finished' ? RESULT_EXPIRY_MS : STEP_MS);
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

    const dead = moves.filter(({ player, head }) => (
      player.snake.slice(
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
      const code = randomRoomCode();
      return response(JSON.stringify({ code }), 201, origin);
    }

    const match = url.pathname.match(/^\/room\/([A-HJ-NP-Z2-9]{8})$/);
    if (request.method === 'GET' && match && request.headers.get('Upgrade') === 'websocket') {
      const id = env.GAME_ROOMS.idFromName(match[1]);
      return env.GAME_ROOMS.get(id).fetch(request);
    }
    return response(JSON.stringify({ error: 'Not found' }), 404, origin);
  },
};
