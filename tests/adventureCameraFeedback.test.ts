import assert from "node:assert/strict";
import test from "node:test";
import { CombatCamera } from "@/game/feedback/CombatCamera";
import { CameraZoomPulse, configureCamera } from "@/game/world/cameraRig";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

function lensFixture() {
  const camera = {
    zoom: 2,
    writes: [] as number[],
    setZoom(value: number) {
      this.zoom = value;
      this.writes.push(value);
    },
    setBounds() {},
    setRoundPixels() {},
    setSize() {},
  };
  const lens = new CameraZoomPulse(
    camera as unknown as ConstructorParameters<typeof CameraZoomPulse>[0],
  );
  return { camera, lens };
}

test("delayed pulse and breath combine without compounding or rewriting settled zoom", () => {
  const { camera, lens } = lensFixture();
  lens.setBreath(0.01);
  lens.trigger(0.035, false);
  assert.deepEqual(camera.writes, []);
  lens.update(80);
  assert.equal(camera.zoom, 2 * (1.01 + 0.035));
  assert.equal(lens.baseZoom, 2);
  lens.update(80);
  lens.update(16);
  assert.deepEqual(camera.writes, [2 * (1.01 + 0.035), 2.02]);
  lens.setBreath(0);
  lens.update(16);
  assert.equal(camera.zoom, 2);
});

test("an immediate guard break replaces the parry pulse and reset preserves a later resize", () => {
  const { camera, lens } = lensFixture();
  lens.setInkStageFour(true);
  lens.update(3000);
  lens.trigger(0.06, true);
  lens.trigger(0.05, true);
  assert.deepEqual(camera.writes, [2.08, 2.08 * 1.06, 2.08 * 1.05]);
  lens.update(40);
  assert.ok(camera.zoom < 2.08, "spring undershoots the ink lens");
  assert.equal(lens.baseZoom, 2);
  camera.setZoom(3);
  lens.reset();
  lens.update(160);
  assert.equal(lens.baseZoom, 3);
  assert.equal(camera.zoom, 3);
});

test("negative breath respects world bounds during a resize and releases the floor on cleanup", () => {
  const { camera, lens } = lensFixture();
  const sys = { ...getTestSystems() };
  const { world } = sys;
  const callbacks = new Set<() => void>();
  const scale = {
    width: world.widthTiles * world.tileSize,
    height: world.heightTiles * world.tileSize,
    on(name: string, fn: () => void) {
      assert.equal(name, "resize");
      callbacks.add(fn);
    },
    off(name: string, fn: () => void) {
      assert.equal(name, "resize");
      callbacks.delete(fn);
    },
  };
  const scene = { cameras: { main: camera }, scale };
  const release = configureCamera(
    scene as unknown as Parameters<typeof configureCamera>[0],
    sys,
    undefined,
    1,
  );
  lens.setBreath(-0.01);
  lens.update(16);
  assert.equal(camera.zoom, 1);
  scale.width *= 2;
  for (const fit of callbacks) fit();
  lens.setBreath(-0.02);
  lens.update(16);
  assert.equal(camera.zoom, 2);
  release();
  assert.equal(callbacks.size, 0);
  lens.setBreath(-0.01);
  lens.update(16);
  assert.equal(camera.zoom, 1.98);
});

function sceneFixture(reducedMotion: boolean, shakeEnabled: boolean) {
  const { camera } = lensFixture();
  const calls: unknown[][] = [];
  const main = Object.assign(camera, {
    width: 800,
    height: 600,
    followOffset: { x: 0, y: 0 },
    setFollowOffset(x: number, y: number) {
      calls.push(["offset", x, y]);
      this.followOffset = { x, y };
    },
    shake(...args: [number, number, boolean]) {
      calls.push(["shake", ...args]);
    },
  });
  const scene = { cameras: { main }, game: { loop: { delta: 160 } } };
  const feedback = new CombatCamera(
    scene as unknown as ConstructorParameters<typeof CombatCamera>[0],
    reducedMotion,
    shakeEnabled,
    (state) => {
      calls.push(["matte", state.hero.x]);
      return true;
    },
  );
  return { camera, feedback, calls };
}

const shake = { durationMs: 170, intensity: 0.008 };

test("composition precedes the matte query and participates in the next lens update", () => {
  const { camera, feedback, calls } = sceneFixture(false, true);
  const sys = getTestSystems();
  const camp = sys.world.campfire;
  const state = createTestRun({
    hero: { x: camp.x - 40, y: camp.y },
    enemiesById: {},
  });
  feedback.sync(state, sys);
  assert.deepEqual(calls, [
    ["offset", -6 * (1 - Math.exp(-1)), -0],
    ["matte", state.hero.x],
  ]);
  assert.deepEqual(camera.writes, []);
  feedback.update(3000);
  assert.equal(camera.zoom, 2.08);
  feedback.shake(shake);
  feedback.setBreath(0.01);
  feedback.impact(shake, 0.05, true);
  assert.deepEqual(calls.slice(2), [
    ["shake", 170, 0.008, false],
    ["shake", 170, 0.008, true],
  ]);
  assert.equal(camera.zoom, 2.08 * (1.01 + 0.05));
  assert.equal(feedback.baseZoom, 2);
  feedback.reset();
  assert.equal(camera.zoom, 2);
});

test("shake disabled silences breath but preserves immediate impact zoom", () => {
  const { camera, feedback, calls } = sceneFixture(false, false);
  feedback.setBreath(0.01);
  feedback.impact(shake, 0.05, true);
  feedback.update(160);
  assert.deepEqual(calls, []);
  assert.deepEqual(camera.writes, [2.1, 2]);
});

test("reduced motion skips composition, feature lookup, breath and impact", () => {
  const { camera, feedback, calls } = sceneFixture(true, true);
  feedback.sync(createTestRun(), getTestSystems());
  feedback.setBreath(0.01);
  feedback.shake(shake);
  feedback.impact(shake, 0.05, true);
  feedback.update(160);
  assert.deepEqual(calls, []);
  assert.deepEqual(camera.writes, []);
});
