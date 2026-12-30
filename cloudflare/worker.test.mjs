import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { GameRoom } from './worker.js';

async function makeRoom(initialGame) {
  const ctx = {
    blockConcurrencyWhile: (callback) => callback(),
    storage: {
      get: async () => null,
      put: async () => {},
      setAlarm: async () => {},
      deleteAll: async () => {},
    },
    getWebSockets: () => [],
  };
  const room = new GameRoom(ctx, {});
  await room.ready;
  room.game = initialGame;
  return room;
}

function player(id, snake, direction) {
  return {
    id,
    name: id,
    score: 0,
    snake,
    direction,
    nextDirection: direction,
    connected: true,
  };
}

function game(players, food) {
  return {
    status: 'running',
    players,
    food,
    tick: 0,
    endsAt: Date.now() + 60_000,
  };
}

test('both players score when they reach the shared food on the same tick', async () => {
  const room = await makeRoom(game([
    player('player-one', [{ x: 2, y: 3 }, { x: 1, y: 3 }], 'right'),
    player('player-two', [{ x: 4, y: 3 }, { x: 5, y: 3 }], 'left'),
  ], { x: 3, y: 3 }));
  room.step();

  assert.deepEqual(room.game.players.map(({ score }) => score), [1, 1]);
  assert.notDeepEqual(room.game.food, { x: 3, y: 3 });
});

test('snakes can overlap without colliding with one another', async () => {
  const room = await makeRoom(game([
    player('player-one', [{ x: 5, y: 5 }, { x: 4, y: 5 }], 'right'),
    player('player-two', [{ x: 7, y: 5 }, { x: 8, y: 5 }], 'left'),
  ], { x: 10, y: 10 }));
  room.step();

  assert.equal(room.game.status, 'running');
  assert.deepEqual(room.game.players.map(({ snake }) => snake[0]), [
    { x: 6, y: 5 },
    { x: 6, y: 5 },
  ]);
});

test('moving into the tail is safe unless that move eats and grows the snake', async () => {
  const snakes = [
    player('player-one', [
      { x: 5, y: 5 },
      { x: 5, y: 6 },
      { x: 6, y: 6 },
      { x: 6, y: 5 },
    ], 'right'),
    player('player-two', [{ x: 15, y: 15 }, { x: 14, y: 15 }], 'right'),
  ];
  const room = await makeRoom(game(snakes, { x: 10, y: 10 }));

  room.step();
  assert.equal(room.game.status, 'running');

  room.game.players[0].snake = [
    { x: 5, y: 5 },
    { x: 5, y: 6 },
    { x: 6, y: 6 },
    { x: 6, y: 5 },
  ];
  room.game.players[0].direction = 'right';
  room.game.players[0].nextDirection = 'right';
  room.game.food = { x: 6, y: 5 };
  room.step();

  assert.equal(room.game.status, 'finished');
  assert.equal(room.game.winnerId, 'player-two');
});

test('running into a wall of the chosen playfield loses the round', async () => {
  const room = await makeRoom({
    ...game([
      player('player-one', [{ x: 7, y: 9 }, { x: 6, y: 9 }], 'right'),
      player('player-two', [{ x: 16, y: 2 }, { x: 17, y: 2 }], 'left'),
    ], { x: 0, y: 0 }),
    arena: 'pit',
  });
  room.step();

  assert.equal(room.game.endReason, 'crash');
  assert.equal(room.game.winnerId, 'player-two');
});

test('both snakes have at least ten free steps ahead in every playfield', async () => {
  for (const arena of ['square', 'hex', 'oct', 'pit', 'maze']) {
    const room = await makeRoom({
      ...game([player('player-one', [], null), player('player-two', [], null)], null),
      arena,
    });
    room.startGame();
    for (let step = 0; step < 10; step += 1) room.step();
    assert.equal(room.game.status, 'running', arena);
  }
});

test('a player who is away when the round starts gets the full grace period', async () => {
  const away = { ...player('player-one', [], null), connected: false, disconnectedAt: Date.now() - 60_000 };
  const room = await makeRoom(game([away, player('player-two', [], null)], null));
  room.startGame();
  await room.alarm();

  assert.equal(room.game.status, 'running');
});

async function createRoom(body, takenCodes = 0) {
  const attempts = [];
  const env = {
    ALLOWED_ORIGINS: 'https://vinceeb1990.github.io',
    GAME_ROOMS: {
      idFromName: (code) => code,
      get: (code) => ({
        fetch: async (url, init) => {
          const room = await makeRoom(attempts.length < takenCodes ? game([], null) : null);
          attempts.push({ code, room });
          return room.fetch(new Request(url, init));
        },
      }),
    },
  };
  const response = await worker.fetch(new Request('https://game.example/api/rooms', {
    method: 'POST',
    headers: { Origin: 'https://vinceeb1990.github.io', 'Content-Type': 'application/json' },
    body,
  }), env);
  return { response, result: await response.json(), attempts };
}

test('room creation returns a four-character code and keeps the chosen settings', async () => {
  const { response, result, attempts } = await createRoom('{"minutes":10,"arena":"maze","speed":8}');

  assert.equal(response.status, 201);
  assert.match(result.code, /^[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://vinceeb1990.github.io');
  const { minutes, arena, speed, code } = attempts[0].room.game;
  assert.deepEqual({ minutes, arena, speed, code }, { minutes: 10, arena: 'maze', speed: 8, code: result.code });
});

test('missing or invalid settings fall back to five minutes, classic, speed five', async () => {
  for (const body of ['', '{}', '{"minutes":999,"arena":"moon","speed":0}']) {
    const { attempts } = await createRoom(body);
    const { minutes, arena, speed } = attempts[0].room.game;
    assert.deepEqual({ minutes, arena, speed }, { minutes: 5, arena: 'square', speed: 5 });
  }
});

test('a code that is still in use is skipped', async () => {
  const { response, result, attempts } = await createRoom('{}', 2);

  assert.equal(response.status, 201);
  assert.equal(attempts.length, 3);
  assert.equal(result.code, attempts[2].code);
});

test('room creation rejects origins not configured for the game', async () => {
  const response = await worker.fetch(new Request('https://game.example/api/rooms', {
    method: 'POST',
    headers: { Origin: 'https://attacker.example' },
    body: '{}',
  }), { ALLOWED_ORIGINS: 'https://vinceeb1990.github.io' });

  assert.equal(response.status, 403);
});
