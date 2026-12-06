import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import { updateEnemies } from "@/systems/EnemyManager";
import {
  edgeDisplacement,
  flankDisplacement,
  torchBand,
} from "@/systems/combat/tacticalMovement";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { ElementGrid } from "@/systems/world/elementGrid";
import { FlowField, withLightAvoidance } from "@/systems/world/flowField";
import { LightGrid } from "@/systems/world/lightGrid";
import { heldTorchRadius } from "@/systems/world/runLight";
import { toggleTorchStance } from "@/systems/world/torchStance";
import { WorldContext } from "@/systems/world/worldContext";
import { TILE } from "@/systems/world/worldTypes";
import {
  addTestEnemy,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

const light = new LightGrid(16);
const flare = { id: "lamp", x: 24, y: 8, radius: 8 };

test("the opt-in flow pays more for lit cells, preserves impassable cells, and updates when a lamp goes out", () => {
  light.sync(15, [flare]);
  const cost = (x: number, y: number) => (x === 1 && y === -2 ? 0 : 1);
  const weighted = withLightAvoidance(cost, light);
  assert.ok(weighted(1, 0) > weighted(1, 1));
  assert.equal(weighted(1, 1), 1);
  assert.equal(weighted(1, -2), 0);
  const field = new FlowField(9);
  const next = { x: 0, y: 0 };
  field.compute(0, 0, weighted);
  assert.ok(field.step(2, 0, next));
  assert.notEqual(next.y, 0);
  light.sync(15, []);
  field.update(0, 0, weighted);
  field.step(2, 0, next);
  assert.deepEqual(next, { x: 1, y: 0 });
});

test("actors without the marker keep the original flow even when shadow actors use a separate field", () => {
  const lamp = new LightGrid(16);
  lamp.sync(1, [flare]);
  const ctx = new WorldContext({
    tileSize: 16,
    tuning: { brightCost: 0, fireCost: 0, hearingTiles: 0 },
    light: lamp,
    elements: new ElementGrid(16),
    terrain: {
      fireproof: () => false,
      flammable: () => true,
      snowy: () => false,
    },
    solid: () => false,
    opaque: () => false,
  });
  ctx.prepare({ x: 8, y: 8 }, 0);
  const actor = { x: 40, y: 8 };
  const next = { x: 0, y: 0 };
  ctx.steer(actor, -1, 0, next, true);
  assert.ok(Math.abs(next.y) > 0);
  ctx.steer(actor, -1, 0, next);
  assert.deepEqual(next, { x: -1, y: 0 });
  lamp.sync(1, []);
  ctx.steer(actor, -1, 0, next);
  ctx.steer(actor, -1, 0, next, true);
  assert.deepEqual(next, { x: -1, y: 0 });
});

test("even and odd melee entities take opposing wings with forward progress and a wider peak angle", () => {
  const forward = { x: 2, y: 0 };
  const left = flankDisplacement(forward, "wave_20", 2);
  const right = flankDisplacement(forward, "wave_21", 2);
  assert.ok(left.y < 0 && right.y > 0);
  assert.equal(left.x, right.x);
  assert.ok(left.x > 0);
  assert.ok(Math.abs(Math.hypot(left.x, left.y) - 2) < 1e-9);
  assert.deepEqual(flankDisplacement(forward, 20, 1), forward);
  assert.ok(
    Math.abs(flankDisplacement(forward, 21, 2, true).y) > Math.abs(right.y),
  );
});

test("ranged vectors retreat inside, hold inside the specified band, and approach outside", () => {
  const normal = torchBand(40);
  assert.deepEqual(normal, { near: 38, far: 46 });
  assert.ok(edgeDisplacement({ x: 30, y: 0 }, normal, 3, 0).x < 0);
  assert.equal(edgeDisplacement({ x: 40, y: 0 }, normal, 3, 0).x, 0);
  assert.ok(edgeDisplacement({ x: 52, y: 0 }, normal, 3, 0).x > 0);
  assert.ok(edgeDisplacement({ x: 40, y: 0 }, torchBand(60), 3, 0).x < 0);
  assert.ok(edgeDisplacement({ x: 40, y: 0 }, torchBand(24), 3, 0).x > 0);
});

function arena() {
  const base = getTestSystems();
  const tile = base.world.tileSize;
  const world = {
    ...base.world,
    tiles: base.world.tiles.map(() => TILE.floor),
  };
  const sys = { ...base, world };
  const state = createTestRun({
    systems: sys,
    enemiesById: {},
    phase: "night",
    hero: {
      x: 25.5 * tile,
      y: 20.5 * tile,
      light: sys.data.balance.stats.light.max,
    },
  });
  const events: GameEvent[] = [];
  const enemy = (id: string, kind: string, dx: number, dy = 0) =>
    addTestEnemy(state, sys, kind, {
      id,
      x: state.hero.x + dx,
      y: state.hero.y + dy,
      targetId: "player",
      phase: "chase",
      nextSense: state.elapsedSec + 10,
    });
  function tick() {
    state.elapsedSec += 1 / 60;
    updateEnemies(state, sys, 1 / 60, events);
  }
  return { sys, state, events, enemy, tick, tile };
}

test("the live pursuit fans out ordinary adventure melee and widens the fan in a peak", () => {
  const run = (peak: boolean, eternal = false) => {
    const battle = arena();
    if (eternal) createEternalRuntime(battle.state);
    if (peak)
      battle.state.tension = {
        phase: "peak",
        value: 1,
        timerSec: 0,
        peakIds: [],
      };
    const a = battle.enemy("attacker_20", "snow_weasel", battle.tile * 4);
    const b = battle.enemy("attacker_21", "frost_rat", battle.tile * 6);
    battle.tick();
    return [a.y - battle.state.hero.y, b.y - battle.state.hero.y];
  };
  const regular = run(false);
  const peak = run(true);
  assert.ok(regular[0] * regular[1] < 0);
  assert.ok(Math.abs(peak[0]) > Math.abs(regular[0]));
  assert.deepEqual(run(true, true), [0, 0]);
});

test("the seeded and legacy ranged update repositions, holds the edge, and respects a committed tell", () => {
  const battle = arena();
  const { state, sys, enemy, tick, events } = battle;
  const r = heldTorchRadius(state, sys);
  const near = enemy("bow_0", "frost_crow", r * 0.6);
  const far = enemy("bow_1", "mill_spider", -r * 1.5);
  const spacing = (e: typeof near) =>
    Math.hypot(e.x - state.hero.x, e.y - state.hero.y);
  tick();
  assert.ok(spacing(near) > r * 0.6);
  assert.ok(spacing(far) < r * 1.5);
  const heard = new Set();
  for (let i = 0; i < 110 && heard.size < 2; i++) {
    tick();
    for (const archer of [near, far]) {
      if (archer.phase !== "windup" || heard.has(archer.id)) continue;
      const band = torchBand(r);
      assert.ok(spacing(archer) >= band.near && spacing(archer) <= band.far);
      heard.add(archer.id);
    }
  }
  assert.equal(heard.size, 2);
  assert.ok(
    events.some((e) => e.type === EVT.windup && e.payload.id === far.id),
  );
  const committed = far.x;
  toggleTorchStance(state, "flare", events, sys);
  tick();
  assert.equal(far.x, committed);
  near.phase = "chase";
  const before = spacing(near);
  tick();
  assert.ok(spacing(near) > before);
});

test("a ranged enemy positioned across an opaque wall does not begin its tell through the wall", () => {
  const { state, sys, tile, events, enemy, tick } = arena();
  const r = heldTorchRadius(state, sys);
  const e = enemy("bow_1", "frost_crow", r);
  const x = Math.floor(state.hero.x / tile) + 1;
  const row = Math.floor(state.hero.y / tile);
  for (let y = row - 2; y <= row + 2; y++)
    sys.world.tiles[y * sys.world.widthTiles + x] = TILE.wall;
  tick();
  assert.equal(e.phase, "chase");
  assert.notEqual(e.y, state.hero.y);
  assert.equal(
    events.some((event) => event.type === EVT.windup),
    false,
  );
});

test("the old ranged spacing remains available in Eternal and after the held torch goes out", () => {
  for (const eternal of [false, true]) {
    const { enemy, state, tile, tick } = arena();
    if (eternal) createEternalRuntime(state);
    else state.hero.light = 0;
    const e = enemy("bow_0", "frost_crow", tile * 3.5);
    tick();
    assert.equal(e.phase, "windup");
  }
});
