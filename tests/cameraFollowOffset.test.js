import assert from "node:assert/strict";
import test from "node:test";
import { CameraComposition } from "@/game/world/cameraComposition";

function fixture() {
  const camera = {
    width: 960,
    height: 540,
    zoom: 2,
    followOffset: { x: 0, y: 0 },
    writes: [],
    setFollowOffset(x, y) {
      this.writes.push([x, y]);
      this.followOffset.x = x;
      this.followOffset.y = y;
    },
  };
  const state = { hero: { x: 300, y: 300 }, enemiesById: {} };
  const world = { tileSize: 16, campfire: { x: 50, y: 50 } };
  const sys = { world, data: { enemies: new Map() } };
  const composition = new CameraComposition();
  return {
    camera,
    state,
    sys,
    sync(ms = 16) {
      composition.update(camera, state, sys, ms);
    },
  };
}

test("stationary Adventure composition leaves the same Phaser offset alone", () => {
  const { camera, sync } = fixture();
  sync();
  assert.deepEqual(camera.writes, [[-0, -0]]);
  for (let i = 0; i < 24; i++) sync();
  assert.deepEqual(camera.writes, [[-0, -0]]);
  camera.followOffset.x = 9;
  camera.followOffset.y = 3;
  sync();
  sync();
  assert.deepEqual(camera.writes, [
    [-0, -0],
    [-0, -0],
  ]);
  assert.deepEqual(camera.followOffset, { x: -0, y: -0 });
});

test("movement and qualifying boss still change offset with the original blend", () => {
  const { camera, state, sys, sync } = fixture();
  const blend = 1 - Math.exp(-1);
  sync();
  state.hero.x += 2;
  sync(160);
  const movement = 16 * blend;
  assert.deepEqual(camera.writes.at(-1), [-movement, -0]);

  sys.data.enemies.set("ordinary", { attack: { type: "contact" } });
  sys.data.enemies.set("phaseBoss", {
    seedType: "warden_phase",
    attack: { type: "contact" },
  });
  state.enemiesById.near = { enemyId: "ordinary", x: 305, y: 300, hp: 6 };
  state.enemiesById.boss = { enemyId: "phaseBoss", x: 302, y: 320, hp: 8 };
  sync(160);
  const x = movement + (0 - movement) * blend;
  const y = 3 * blend;
  assert.deepEqual(camera.writes.at(-1), [-x, -y]);

  state.enemiesById.boss.hp = 0;
  sync(160);
  assert.deepEqual(camera.writes.at(-1), [
    -(x + (0 - x) * blend),
    -(y + (0 - y) * blend),
  ]);
});
