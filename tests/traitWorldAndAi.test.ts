import assert from "node:assert/strict";
import { it } from "node:test";
import { runEnemyAi } from "@/core/ai/aiRunner";
import { enemyAiPrograms } from "@/core/ai/compileEnemyAi";
import type { SeedContext } from "@/core/ai/aiTypes";
import { PlayerVitalsTrait, InventorySummaryTrait } from "@/core/ecs/hudTraits";
import { TraitWorld, defineTrait } from "@/core/ecs/traitWorld";
import { createRun } from "@/core/run";
import { dataFiles } from "@/core/gameData";
import authoredEnemies from "@/data/enemies.json";
import { validateGameData } from "@/core/dataValidator";
import { publishHudTraits } from "@/core/hud";
import { InkStatusTrait } from "@/features/ink/sim/inkStatusTrait";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { updateEnemies } from "@/systems/EnemyManager";
import { addTestEnemy, createTestRun, getTestSystems } from "./fixtures/testFactories";

it("versions and notifications follow changed values, isolated by entity and trait", () => {
  const world = new TraitWorld();
  const vitals = defineTrait(() => ({ hp: 0, hunger: 0 }));
  const ink = defineTrait(() => ({ tier: 0 }));
  const seen: number[] = [];
  const release = world.subscribe(1, vitals, () => seen.push(world.read(1, ink)?.tier ?? -1));
  world.begin();
  world.draft(1, vitals).hp = 8;
  world.commit(1, vitals);
  world.draft(1, ink).tier = 4;
  world.commit(1, ink);
  assert.deepEqual(seen, []);
  world.end();
  assert.deepEqual(seen, [4]);

  const original = world.read(1, vitals);
  assert.equal(world.commit(1, vitals), false);
  world.commit(2, vitals);
  assert.equal(world.version(1, vitals), 1);
  assert.equal(world.read(1, vitals), original);

  world.clearEntity(1);
  assert.equal(world.read(1, vitals), null);
  assert.equal(world.version(1, vitals), 2);
  assert.deepEqual(seen, [4, -1]);
  assert.notEqual(world.read(2, vitals), null);
  release();
  world.commit(1, vitals);
  assert.deepEqual(seen, [4, -1]);
});

it("HUD projection keeps stable snapshots on stationary and movement-only updates", () => {
  const world = new TraitWorld();
  const sys = getTestSystems();
  const state = createTestRun();
  publishHudTraits(world, 0, state, sys);
  const inventory = world.read(0, InventorySummaryTrait)!;
  const ink = world.read(0, InkStatusTrait);
  const vitals = world.read(0, PlayerVitalsTrait);
  assert.ok(Object.isFrozen(inventory.slots));
  assert.ok(Object.isFrozen(inventory.slots[0]));
  publishHudTraits(world, 0, state, sys);
  state.hero.x += 16;
  publishHudTraits(world, 0, state, sys);
  assert.equal(world.read(0, InventorySummaryTrait), inventory);
  assert.equal(world.read(0, InkStatusTrait), ink);
  assert.equal(world.read(0, PlayerVitalsTrait), vitals);
  state.hero.hp -= 1;
  publishHudTraits(world, 0, state, sys);
  assert.equal(world.version(0, PlayerVitalsTrait), 2);
  assert.equal(world.version(0, InkStatusTrait), 1);
  state.inventory.berry = 5;
  publishHudTraits(world, 0, state, sys);
  assert.equal(world.read(0, InventorySummaryTrait)?.slots.find((row) => row.itemId === "berry")?.count, 5);
  assert.notEqual(inventory.slots.find((row) => row.itemId === "berry")?.count, 5);
});

it("ink HUD updates at wet and brittle transitions, not on duration changes", () => {
  const world = new TraitWorld();
  const state = createTestRun();
  const sys = getTestSystems();
  const seen: boolean[][] = [];
  const release = world.subscribe(0, InkStatusTrait, () => {
    const { wet, brittle } = world.read(0, InkStatusTrait)!;
    seen.push([wet, brittle]);
  });
  for (const [wet, brittle] of [[0, 0], [2, 0], [1, 0], [0, 2], [0, 1], [0, 0]]) {
    state.hero.chemistryStatus = { wet, brittle, iceContact: false, wetFrozen: false };
    publishHudTraits(world, 0, state, sys);
  }
  release();
  assert.deepEqual(seen, [[false, false], [true, false], [false, true], [false, false]]);
  assert.equal(world.version(0, InventorySummaryTrait), 1);
});

it("vitals publish Bitter Cold as a scalar only for a run with the contract", () => {
  const sys = getTestSystems();
  const world = new TraitWorld();
  publishHudTraits(world, 0, createTestRun(), sys);
  assert.equal(world.read(0, PlayerVitalsTrait)?.extinguishedTorchHurts, false);
  const harsh = createRun({ systems: sys, seed: 12345, difficultyContractIds: ["bitter_cold"] });
  publishHudTraits(world, 0, harsh, sys);
  assert.equal(world.read(0, PlayerVitalsTrait)?.extinguishedTorchHurts, true);
});

function encounter(enemyId: string, data = getTestSystems().data) {
  const sys = { ...getTestSystems(), data };
  const actor = addTestEnemy(createTestRun({ systems: sys }), sys, enemyId, { x: 0, y: 0, phase: "chase" });
  const config = data.enemies.get(enemyId)!;
  const plan = enemyAiPrograms(data).get(enemyId)!;
  const events: unknown[][] = [];
  const hits: unknown[][] = [];
  const threats: unknown[][] = [];
  let tag: string | undefined;
  const ctx: SeedContext = {
    config, distance: 0, tileSize: data.tileSize,
    hasTag: (key) => key === tag,
    emitEvent: (type, x, y, payload) => events.push([type, x, y, payload]),
    moveBy: (enemy, dx, dy) => { enemy.x += dx; enemy.y += dy; },
    checkPlayerHit: (_enemy, ...args) => { hits.push(args); return true; },
    spawnEnemyThreat: (_enemy, aim, attack, damage) => threats.push([aim.x, aim.y, attack.mode, damage]),
  };
  return {
    actor, config, events, hits, threats,
    setTag: (value: string) => { tag = value; },
    step(distance: number, dt = 1 / 60) {
      ctx.distance = distance;
      if (actor.phase !== "chase") actor.phaseSec -= dt;
      if (actor.phase === "recovery" && actor.phaseSec <= 0) actor.phase = "chase";
      runEnemyAi(plan, actor, dt, { x: actor.x + distance, y: actor.y }, ctx);
    },
  };
}

it("cloned GameData keeps authored AI data and compiles a separate cache", () => {
  const original = getTestSystems().data;
  const clone = structuredClone(original);
  assert.notEqual(enemyAiPrograms(clone), enemyAiPrograms(original));
  assert.equal(enemyAiPrograms(clone), enemyAiPrograms(clone));
  const fight = encounter("snow_weasel", clone);
  fight.step(10);
  assert.equal(fight.actor.phaseSec, fight.config.attack.windupSec);
});

it("lunge keeps the windup, movement, one-hit latch and recovery order", () => {
  const fight = encounter("snow_weasel");
  const { actor, config, events, hits } = fight;
  fight.step(1000);
  assert.ok(actor.x > 0);
  fight.step(10);
  assert.equal(actor.phase, "windup");
  assert.equal(actor.phaseSec, config.attack.windupSec);
  assert.equal(events.length, 2);
  fight.step(10, actor.phaseSec);
  assert.equal(actor.phase, "attack");
  fight.step(10);
  assert.equal(hits.length, 1);
  fight.step(10, actor.phaseSec);
  assert.equal(hits.length, 1);
  assert.equal(actor.phase, "recovery");
  assert.equal(actor.phaseSec, config.attack.recoverSec);
});

it("stalk attacks once with its reach and cone, ranged preserves the locked aim", () => {
  const stalk = encounter("rotted_woodcutter");
  stalk.step(10);
  stalk.step(10, stalk.actor.phaseSec);
  assert.deepEqual(stalk.hits, [[stalk.config.attack.reachTiles! * getTestSystems().data.tileSize, undefined, 130]]);
  assert.equal(stalk.actor.phase, "recovery");
  for (const id of ["frost_crow", "bog_spitter"]) {
    const ranged = encounter(id);
    ranged.step(10);
    assert.ok(ranged.actor.x < 0);
    ranged.step(ranged.config.attack.preferredTiles! * getTestSystems().data.tileSize);
    assert.equal(ranged.actor.phase, "windup");
    const aim = ranged.actor.aimX;
    ranged.step(1000, ranged.actor.phaseSec);
    assert.deepEqual(ranged.threats, [[aim, 0, ranged.config.attack.mode, undefined]]);
    assert.equal(ranged.actor.aimX, undefined);
    assert.equal(ranged.actor.phase, "recovery");
  }
});

function withAiEdits() {
  const enemies = structuredClone(authoredEnemies) as typeof authoredEnemies & {
    enemies: { id: string; ai?: unknown }[];
  };
  const base = enemies.enemies.find((row) => row.id === "snow_weasel") as { id: string; ai?: unknown };
  const variant = enemies.enemies.find((row) => row.id === "frost_rat") as { id: string; ai?: unknown };
  base.ai = { chase: { engage: { actions: { cue: { duration: 0.8 } } } } };
  variant.ai = { chase: { changedByInk: {
    priority: 1, when: [{ op: "HasTag", tag: "State.Ink.Tier4" }],
    actions: { reset: { op: "Recover", duration: 2 } },
  } } };
  return { enemies, base };
}

it("A3 inheritance patches one named step and can append a GAS-conditional branch", () => {
  const { enemies } = withAiEdits();
  const data = validateGameData({ ...dataFiles, enemies });
  const variant = encounter("frost_rat", data);
  variant.step(10);
  assert.equal(variant.actor.phaseSec, 0.8);
  variant.actor.phase = "chase";
  variant.setTag("State.Ink.Tier4");
  variant.step(10);
  assert.equal(variant.actor.phase, "recovery");
  assert.equal(variant.actor.phaseSec, 2);
});

it("reports invalid draft opcodes at the authored row without altering the live plan", () => {
  const { enemies, base } = withAiEdits();
  base.ai = { chase: { engage: { actions: { cue: { op: "UnknownNode" } } } } };
  assert.throws(() => validateGameData({ ...dataFiles, enemies }),
    /enemies\.json\.enemies\[0\]\.ai\.chase\.engage\.actions\.cue\.op: unknown variant UnknownNode \(entry snow_weasel\)/);
  const live = encounter("snow_weasel");
  live.step(10);
  assert.equal(live.actor.phaseSec, live.config.attack.windupSec);
});

it("an opted-in elite uses an authored branch against the live GAS tag set", () => {
  const { enemies } = withAiEdits();
  const elite = enemies.enemies.find((row) => row.id === "scarred_alpha")!;
  Object.assign(elite, { aiDriver: "atomic", ai: { chase: { ink: {
    priority: 1, when: [{ op: "HasTag", tag: "State.Ink.Tier4" }],
    actions: { rest: { op: "Recover", duration: 2 } },
  } } } });
  const sys = { ...getTestSystems(), data: validateGameData({ ...dataFiles, enemies }) };
  const state = createTestRun({ systems: sys, phase: "night" });
  const actor = addTestEnemy(state, sys, "scarred_alpha", {
    x: state.hero.x + 2, y: state.hero.y, targetId: "player", phase: "chase",
  });
  getInkState(state).stage = 4;
  updateEnemies(state, sys, 1 / 60, []);
  assert.equal(actor.phase, "recovery");
  assert.equal(actor.phaseSec, 2);
  assert.equal(actor.bossFsm, undefined);
});
