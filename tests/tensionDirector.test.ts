import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { createRun, step } from "@/core/run";
import { loadRun, saveRun } from "@/core/save";
import type { GameEvent } from "@/core/types";
import { toVfxEvent } from "@/core/vfxBridge";
import { updateEnemies } from "@/systems/EnemyManager";
import { PLAYER } from "@/systems/combat/ecology";
import {
  spawnNightRaid,
  spawnTensionWave,
  stepAdventureTension,
} from "@/systems/combat/enemySpawn";
import { defeatEnemy } from "@/systems/combat/loot";
import { inRing, spawnRadii } from "@/systems/combat/spawnRules";
import {
  TENSION,
  TENSION_PEAK_SPAWN,
  TENSION_SCOUT_SPAWN,
  advanceTension,
  beginPeak,
  createTensionState,
  recordPeakDefeat,
} from "@/systems/combat/tensionDirector";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { toggleTorchStance } from "@/systems/world/torchStance";
import { TILE } from "@/systems/world/worldTypes";
import {
  addTestEnemy,
  createMemoryStorage,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

test("the director cycles calm → build → peak → relief → calm on tracked defeats", () => {
  const director = createTensionState();
  const tick = (dt: number) =>
    advanceTension(director, dt, "normal", true, true);
  assert.equal(tick(1), undefined);
  assert.equal(director.phase, "calm");
  tick(15);
  assert.equal(director.phase, "build");
  assert.equal(tick(TENSION.build.firstSpawnSec), "scout");
  assert.equal(tick(100), "peak");
  assert.equal(director.phase, "build");
  beginPeak(director, []);
  assert.equal(tick(TENSION.peak.retrySec / 2), undefined);
  assert.equal(tick(TENSION.peak.retrySec / 2), "peak");
  beginPeak(director, ["alpha", "beta"]);
  assert.equal(director.phase, "peak");
  assert.equal(tick(1000), undefined);
  assert.equal(recordPeakDefeat(director, "unrelated"), false);
  assert.equal(recordPeakDefeat(director, "alpha"), false);
  assert.equal(recordPeakDefeat(director, "alpha"), false);
  assert.deepEqual(director.peakIds, ["beta"]);
  assert.equal(recordPeakDefeat(director, "beta"), true);
  assert.equal(director.phase, "relief");
  assert.equal(recordPeakDefeat(director, "beta"), false);
  assert.equal(tick(TENSION.reliefSec / 2), undefined);
  assert.equal(director.phase, "relief");
  assert.equal(tick(TENSION.reliefSec / 2), undefined);
  assert.deepEqual(director, createTensionState());
});

test("flare reaches build sooner, dim later, and daylight or shelter holds off a raid", () => {
  const timeToBuild = (stance: "flare" | "normal" | "dim") => {
    const director = createTensionState();
    for (let second = 1; second <= 60; second++) {
      advanceTension(director, 1, stance, true, true);
      if (director.phase === "build") return second;
    }
    throw new Error("build threshold was never reached");
  };
  assert.ok(timeToBuild("flare") < timeToBuild("normal"));
  assert.ok(timeToBuild("normal") < timeToBuild("dim"));
  const director = createTensionState();
  advanceTension(director, 600, "flare", false, true);
  assert.equal(director.phase, "calm");
  assert.equal(director.value, TENSION.calmThreshold);
  advanceTension(director, 600, "flare", true, false);
  assert.equal(director.phase, "calm");
  advanceTension(director, 0.05, "dim", true, true);
  assert.equal(director.phase, "build");
});

test("scout intervals shorten as tension rises", () => {
  const early = {
    ...createTensionState(),
    phase: "build" as const,
    value: 0.35,
  };
  const late = {
    ...createTensionState(),
    phase: "build" as const,
    value: 0.85,
  };
  assert.equal(advanceTension(early, 0.05, "normal", true, true), "scout");
  assert.equal(advanceTension(late, 0.05, "normal", true, true), "scout");
  assert.ok(late.timerSec < early.timerSec);
  assert.ok(late.timerSec >= TENSION.build.fastIntervalSec);
  assert.ok(early.timerSec <= TENSION.build.slowIntervalSec);
});

function arena() {
  const base = getTestSystems();
  const world = {
    ...base.world,
    tiles: new Uint8Array(base.world.tiles.length).fill(TILE.path),
    campfire: { x: 16, y: 16 },
  };
  const sys = { ...base, world };
  const state = createTestRun({
    systems: sys,
    elapsedSec: sys.data.balance.clock.daySec + 75,
    phase: "night",
    enemiesById: {},
    hero: { x: 400, y: 400, inFire: false },
  });
  const events: GameEvent[] = [];
  return { state, sys, events };
}

test("the Adventure step uses the selected stance and skips Eternal", () => {
  const raidNight = () => {
    const fixture = arena();
    const { daySec, nightSec } = fixture.sys.data.balance.clock;
    fixture.state.elapsedSec += 2 * (daySec + nightSec);
    fixture.state.day = 3;
    return fixture;
  };
  const run = (stance: "flare" | "normal" | "dim") => {
    const { state, sys } = raidNight();
    if (stance !== "normal") toggleTorchStance(state, stance, []);
    step(state, { sec: 0.05 }, sys);
    return state.tension!.value;
  };
  assert.ok(run("flare") > run("normal"));
  assert.ok(run("dim") < run("normal"));
  const { state, sys } = raidNight();
  createEternalRuntime(state);
  step(state, { sec: 0.05 }, sys);
  assert.equal(state.tension, undefined);
});

test("peak deploys a close pack with a shared target in the legal ring", () => {
  const { state, sys, events } = arena();
  sys.spawnView = { x: 250, y: 300, width: 300, height: 200 };
  state.tension = { phase: "build", value: 1, timerSec: 0, peakIds: [] };
  stepAdventureTension(state, sys, 0.05, events);
  assert.equal(state.tension.phase, "peak");
  assert.equal(state.tension.peakIds.length, TENSION.peak.packSize);
  const pack = state.tension.peakIds.map((id) => state.enemiesById[id]);
  const ring = spawnRadii(
    sys.data.balance.survival,
    sys.world.tileSize,
    sys.spawnView,
  );
  for (const enemy of pack) {
    assert.equal(enemy.spawnId, TENSION_PEAK_SPAWN);
    assert.equal(enemy.targetId, PLAYER);
    assert.equal(enemy.taskLocked, true);
    assert.ok(inRing(enemy, state.hero, ring, sys.spawnView));
  }
  assert.ok(
    Math.hypot(pack[0].x - pack[1].x, pack[0].y - pack[1].y) <=
      sys.world.tileSize * 2,
  );
  assert.equal(
    events.filter((e) => e.type === EVT.enemySpawned).length,
    pack.length,
  );
  assert.ok(
    events.some(
      (e) => e.type === EVT.tensionPhase && e.payload.phase === "peak",
    ),
  );
});

test("a local elite can claim the final slot, and zero capacity leaves peak pending", () => {
  const { state, sys, events } = arena();
  state.regionId = "frost_ridge";
  const limited = {
    ...sys,
    data: {
      ...sys.data,
      balance: {
        ...sys.data.balance,
        limits: { ...sys.data.balance.limits, activeEnemies: 1 },
      },
    },
  };
  const ids = spawnTensionWave(state, limited, "peak", events);
  assert.equal(ids.length, 1);
  assert.ok(TENSION.peak.elites.includes(state.enemiesById[ids[0]].enemyId));
  state.tension = { phase: "build", value: 1, timerSec: 0, peakIds: [] };
  stepAdventureTension(state, limited, 0.05, events);
  assert.equal(state.tension.phase, "build");
  assert.equal(state.tension.timerSec, TENSION.peak.retrySec);
  assert.deepEqual(state.tension.peakIds, []);
  assert.equal(Object.keys(state.enemiesById).length, 1);
});

test("the last pack kill grants one cache after save and reload without touching seals", () => {
  const { state, sys, events } = arena();
  state.tension = { phase: "build", value: 1, timerSec: 0, peakIds: [] };
  stepAdventureTension(state, sys, 0.05, events);
  const [first, second] = state.tension.peakIds;
  assert.ok(first && second);
  defeatEnemy(state, sys, state.enemiesById[first], events);
  assert.equal(state.tension.phase, "peak");
  assert.ok(!events.some((e) => e.type === EVT.tensionReward));
  const store = createMemoryStorage();
  assert.equal(saveRun(store, state, sys).ok, true);
  const restored = createRun({ systems: sys }, loadRun(store, sys).snapshot);
  assert.deepEqual(restored.tension?.peakIds, [second]);
  const target = restored.enemiesById[second];
  defeatEnemy(restored, sys, target, events);
  defeatEnemy(restored, sys, target, events);
  const rewards = events.filter((e) => e.type === EVT.tensionReward);
  assert.equal(rewards.length, 1);
  assert.ok(toVfxEvent(rewards[0]));
  for (const { itemId, count } of TENSION.reward)
    assert.ok(
      Object.values(restored.groundLoot).some(
        (item) => item.itemId === itemId && item.count === count,
      ),
    );
  assert.equal(restored.tension?.phase, "relief");
  assert.deepEqual(restored.seals, []);
  assert.equal(saveRun(store, restored, sys).ok, true);
  assert.equal(loadRun(store, sys).snapshot?.tension?.phase, "relief");
});

test("abandoning a peak gives relief without loot, and scouts withdraw during it", () => {
  const { state, sys, events } = arena();
  const enemy = addTestEnemy(state, sys, "snow_weasel", {
    spawnId: TENSION_PEAK_SPAWN,
    x: state.hero.x + (TENSION.peak.abandonTiles + 1) * sys.world.tileSize,
    taskLocked: true,
  });
  state.tension = { phase: "peak", value: 1, timerSec: 0, peakIds: [enemy.id] };
  stepAdventureTension(state, sys, 0.05, events);
  assert.equal(state.tension.phase, "relief");
  assert.equal(enemy.taskLocked, false);
  assert.equal(enemy.spawnId, TENSION_SCOUT_SPAWN);
  enemy.x = state.hero.x + 20;
  enemy.homeX = state.hero.x + 100;
  enemy.nightRound = state.day;
  enemy.phase = "windup";
  enemy.targetId = PLAYER;
  enemy.phaseSec = 0;
  const x = enemy.x;
  updateEnemies(state, sys, 0.05, events);
  assert.equal(enemy.phase, "idle");
  assert.ok(enemy.x > x);
  spawnNightRaid(state, sys, events);
  stepAdventureTension(state, sys, 1, events);
  assert.ok(
    !events.some(
      (e) => e.type === EVT.tensionReward || e.type === EVT.enemySpawned,
    ),
  );
});
