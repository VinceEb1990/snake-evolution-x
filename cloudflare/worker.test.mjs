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

test('room creation returns a shareable code only to an allowed origin', async () => {
  const env = { ALLOWED_ORIGINS: 'https://vinceeb1990.github.io' };
  const request = new Request('https://game.example/api/rooms', {
    method: 'POST',
    headers: {
      Origin: 'https://vinceeb1990.github.io',
      'Content-Type': 'application/json',
    },
    body: '{}',
  });

  const response = await worker.fetch(request, env);
  const result = await response.json();

  assert.equal(response.status, 201);
  assert.match(result.code, /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://vinceeb1990.github.io');
});

test('room creation rejects origins not configured for the game', async () => {
  const response = await worker.fetch(new Request('https://game.example/api/rooms', {
    method: 'POST',
    headers: { Origin: 'https://attacker.example' },
    body: '{}',
  }), { ALLOWED_ORIGINS: 'https://vinceeb1990.github.io' });

  assert.equal(response.status, 403);
});
