import assert from "node:assert/strict";
import { test } from "node:test";
import { createSurvivalParticles } from "../src/frontend/src/survival/particles.js";

function setup(mode) {
  const state = {};
  const calls = [];
  const { pushFoliageByActors: tick } = createSurvivalParticles({
    mode,
    getState: () => state,
    foliageAround: (...args) => calls.push(args),
  });
  return { state, calls, tick };
}

test("Survival foliage keeps hero, visible enemies and visible wildlife in source order", () => {
  const { state, calls, tick } = setup("survival");
  const player = { x: 16, y: 16 };
  const onEdge = { x: 246, y: 166 };
  const offEdge = { x: 247, y: 16, _px: 247, _py: 16 };
  const animal = { x: 35, y: 61 };
  Object.assign(state, {
    player,
    enemies: [onEdge, offEdge],
    wildlife: [animal],
  });
  tick(0.5);
  assert.deepEqual(calls, []);
  assert.equal(offEdge._px, 247);
  assert.equal(offEdge._py, 16);
  player.x += 3;
  onEdge.x += 3;
  animal.y += 4;
  tick(0.5);
  assert.deepEqual(calls, [
    [19, 16, 6, 0.5, undefined],
    [249, 166, 6, 0.5, 13],
    [35, 65, 8, 0.5, 11],
  ]);
  assert.equal(onEdge._px, 249);
  assert.equal(animal._py, 65);
  assert.equal(offEdge._px, 247);
  calls.length = 0;
  player.x += 2;
  tick(0.5);
  assert.deepEqual(calls, []);
  assert.equal(player._px, 21);
});

test("Other modes ignore wildlife and absent lists do not affect player tracking", () => {
  const { state, calls, tick } = setup("adventure");
  const animal = { x: 1, y: 2, _px: 30, _py: 30 };
  state.wildlife = [animal];
  tick(0.5);
  state.player = { x: 0, y: 0 };
  tick(0.5);
  state.player.y = 5;
  tick(0.5);
  assert.deepEqual(calls, [[0, 5, 10, 0.5, undefined]]);
  assert.equal(animal._px, 30);
});

test("Stationary Survival actors skip distance checks without changing foliage impulses", ({
  mock,
}) => {
  const { state, calls, tick } = setup("survival");
  const player = { x: 16, y: 16 };
  const enemies = Array.from({ length: 6 }, (_, i) => ({ x: 40 + i, y: 20 }));
  const wildlife = Array.from({ length: 6 }, (_, i) => ({ x: 60 + i, y: 30 }));
  Object.assign(state, { player, enemies, wildlife });
  tick(0.5);
  const distance = mock.method(Math, "hypot");
  try {
    for (let i = 0; i < 24; i++) tick(0.5);
    assert.equal(distance.mock.callCount(), 0);
    assert.deepEqual(calls, []);

    player.x += 3;
    player.y += 4;
    enemies[0].x += 2;
    wildlife[0].y += 4;
    tick(0.5);
    assert.equal(distance.mock.callCount(), 3);
    assert.deepEqual(calls, [
      [19, 20, 10, 0.5, undefined],
      [60, 34, 8, 0.5, 11],
    ]);
    assert.equal(enemies[0]._px, 42);

    calls.length = 0;
    tick(0.5);
    assert.equal(distance.mock.callCount(), 3);
    assert.deepEqual(calls, []);
  } finally {
    distance.mock.restore();
  }

  player.x = -0;
  player._px = 0;
  tick(0.5);
  assert(Object.is(player._px, -0));
  assert.deepEqual(calls, []);
});
