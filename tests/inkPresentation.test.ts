import assert from "node:assert/strict";
import test from "node:test";
import { createRun } from "@/core/run";
import { getSystems } from "@/core/systems";
import { EnemyEntity } from "@/entities/EnemyEntity";
import { CameraComposition } from "@/game/world/cameraComposition";
import { CameraZoomPulse } from "@/game/world/cameraRig";
import { canHarvestInkRift, getInkState } from "@/features/ink/sim/inkPolarity";

test("camera leads by 16px, returns to center, and softly frames camp", () => {
  const sys = getSystems();
  const state = createRun({ seed: 42, systems: sys });
  state.enemiesById = {};
  const cam = {
    width: 800,
    height: 600,
    zoom: 1,
    followOffset: { x: 0, y: 0 },
    setFollowOffset(x: number, y: number) {
      this.followOffset.x = x;
      this.followOffset.y = y;
    },
  };
  const rig = new CameraComposition();
  const tick = () =>
    rig.update(
      cam as unknown as Parameters<typeof rig.update>[0],
      state,
      sys,
      16,
    );
  state.hero.x = sys.world.campfire.x + 200;
  state.hero.y = sys.world.campfire.y;
  tick();
  for (let i = 0; i < 120; i++) {
    state.hero.x++;
    tick();
  }
  assert.ok(Math.abs(cam.followOffset.x + 16) < 0.01);
  for (let i = 0; i < 120; i++) tick();
  assert.ok(Math.abs(cam.followOffset.x) < 0.01);
  state.hero.x = sys.world.campfire.x - 40;
  for (let i = 0; i < 120; i++) tick();
  assert.ok(Math.abs(cam.followOffset.x + 6) < 0.01);
});

test("ink lens composes with impact, resize and color restore", () => {
  const cam = {
    zoom: 1,
    setZoom(z: number) {
      this.zoom = z;
    },
  };
  const lens = new CameraZoomPulse(
    cam as unknown as ConstructorParameters<typeof CameraZoomPulse>[0],
  );
  lens.setInkStageFour(true);
  lens.update(16);
  assert.ok(cam.zoom > 1 && cam.zoom < 1.04);
  lens.update(3000);
  assert.equal(cam.zoom, 1.04);
  lens.trigger(0.06, true);
  assert.ok(Math.abs(cam.zoom - 1.04 * 1.06) < 1e-8);
  cam.setZoom(2);
  lens.update(200);
  assert.equal(cam.zoom, 2.08);
  assert.equal(lens.baseZoom, 2);
  lens.setInkStageFour(false);
  lens.update(80);
  assert.ok(cam.zoom < 2.08 && cam.zoom > 2);
  lens.update(3000);
  assert.equal(cam.zoom, 2);
});

test("nearby rift eligibility excludes scars, seal and map edges", () => {
  const sys = getSystems();
  const state = createRun({ seed: 42, systems: sys });
  const ink = getInkState(state);
  ink.stage = 4;
  state.elapsedSec = sys.data.balance.clock.daySec + 90;
  const x = Math.floor(state.hero.x / sys.world.tileSize) + 20;
  const y = Math.floor(state.hero.y / sys.world.tileSize) + 20;
  assert.ok(canHarvestInkRift(state, sys, x, y));
  ink.scarMask.add(`${x},${y}`);
  assert.equal(canHarvestInkRift(state, sys, x, y), false);
  ink.scarMask.clear();
  ink.seal = {
    active: true,
    tx: x,
    ty: y,
    x: x * sys.world.tileSize,
    y: y * sys.world.tileSize,
    radiusTiles: 1,
  };
  assert.equal(canHarvestInkRift(state, sys, x, y), false);
  assert.equal(canHarvestInkRift(state, sys, -1, y), false);
});

test("damage has one white frame, delayed health loss and clean pool reuse", () => {
  const sys = getSystems();
  const state = createRun({ seed: 42, systems: sys });
  const sprite = {
    depth: 0,
    alpha: 1,
    white: false,
    scale: 1,
    setOrigin() {
      return this;
    },
    setPosition() {
      return this;
    },
    setFlipX() {
      return this;
    },
    setDepth(n: number) {
      this.depth = n;
      return this;
    },
    setScale(n: number) {
      this.scale = n;
      return this;
    },
    setAlpha(n: number) {
      this.alpha = n;
      return this;
    },
    setTintFill() {
      this.white = true;
      return this;
    },
    clearTint() {
      this.white = false;
      return this;
    },
    setVisible() {
      return this;
    },
    setActive() {
      return this;
    },
  };
  const scene = {
    time: { now: 0 },
    game: { loop: { delta: 16 } },
    add: { sprite: () => sprite, image: () => ({ ...sprite }) },
  };
  const entity = new EnemyEntity(
    scene as unknown as ConstructorParameters<typeof EnemyEntity>[0],
    "test",
    { x: 0.5, y: 1 },
    "shadow",
  );
  const enemy = {
    ...Object.values(state.enemiesById)[0],
    enemyId: "test",
    x: 20,
    y: 40,
    hp: 10,
    phase: "chase" as const,
  };
  const sync = () => entity.sync(enemy, 16, 640, 1, false, undefined, 0, 40);
  sync();
  enemy.hp = 6;
  sync();
  assert.equal(sprite.white, true);
  assert.ok(sprite.scale > 1);
  assert.equal(entity.bufferedHp, 10);
  scene.time.now += 16;
  sync();
  assert.equal(sprite.white, false);
  assert.equal(entity.bufferedHp, 10);
  scene.time.now += 180;
  sync();
  assert.ok(entity.bufferedHp < 10 && entity.bufferedHp >= 6);
  entity.setActive(false);
  entity.setActive(true);
  enemy.hp = 2;
  sync();
  assert.equal(entity.hitThisFrame, false);
  assert.equal(sprite.scale, 1);
});
