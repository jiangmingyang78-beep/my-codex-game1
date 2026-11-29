import assert from "node:assert/strict";
import test from "node:test";
import { validateGameData } from "@/core/dataValidator";
import { EVT, makeEvent } from "@/core/events";
import { dataFiles } from "@/core/gameData";
import { buildHudModel } from "@/core/hud";
import { applyRunEventsToMeta, emptyMeta } from "@/core/meta";
import { createRun } from "@/core/run";
import { exportRunSave, importRunSave, loadRun, saveRun } from "@/core/save";
import type { GameEvent } from "@/core/types";
import { updateEnemies } from "@/systems/EnemyManager";
import { inFireCircle } from "@/systems/campCircle";
import { bossPattern } from "@/systems/combat/bossMoves";
import {
  aggregateDifficultyContracts,
  contractArchive,
  difficultyModifiers,
  restoreDifficultyContracts,
} from "@/systems/combat/difficultyContracts";
import { bossEnemyWindup } from "@/systems/combat/enemyAi";
import { defeatEnemy } from "@/systems/combat/loot";
import { damageHero, tickHeroTimers, tickSurvival } from "@/systems/survival";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { runTerrain } from "@/systems/world/runElements";
import {
  addTestEnemy,
  createMemoryStorage,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

const sys = getTestSystems();
const catalog = sys.data.difficultyContracts;
const tile = sys.data.tileSize;

function equipped(ids: string[]) {
  return createRun({
    systems: sys,
    seed: 12345,
    runId: "contract-run",
    difficultyContractIds: ids,
  });
}

function fieldSpot() {
  const { world } = sys;
  const run = createTestRun();
  const terrain = runTerrain(run, sys);
  for (let y = 3; y < world.heightTiles - 3; y++) {
    for (let x = 3; x < world.widthTiles - 3; x++) {
      const px = (x + 0.5) * tile;
      const py = (y + 0.5) * tile;
      const regionId = regionIdAt(world, px, py);
      if (
        regionId &&
        !terrain.fireproof(x, y) &&
        !inFireCircle(run, sys, px, py) &&
        !blockedAt(world, {}, px, py, 6) &&
        !blockedAt(world, {}, px + 20, py, 6)
      )
        return { x: px, y: py, regionId };
    }
  }
  throw new Error("No walkable unheated tile in the test map");
}

test("contracts validate their effect types and reject duplicate IDs", () => {
  const {
    difficultyContracts: { contracts },
  } = dataFiles;
  assert.equal(catalog.size, 5);
  assert.throws(
    () =>
      validateGameData({
        ...dataFiles,
        difficultyContracts: {
          contracts: [
            { ...contracts[0], effects: { enemyWindupMultiplier: 0 } },
            ...contracts.slice(1),
          ],
        },
      }),
    /difficultyContracts\.json\.contracts\[0\]\.effects\.enemyWindupMultiplier/,
  );
  assert.throws(
    () =>
      validateGameData({
        ...dataFiles,
        difficultyContracts: {
          contracts: [contracts[1], ...contracts.slice(1)],
        },
      }),
    /difficultyContracts\.json\.contracts.*shadow_frenzy/,
  );
});

test("contracts combine heat and rewards additively, multipliers multiplicatively, and ignore duplicate choices", () => {
  assert.deepEqual(aggregateDifficultyContracts([], catalog), {
    heat: 0,
    rewardMultiplier: 1,
    fuelDrainMultiplier: 1,
    extinguishedDamageIntervalSec: null,
    enemyWindupMultiplier: 1,
    iceOnDeath: false,
    campHealingMultiplier: 1,
    fuelLossOnHit: 0,
    hungerDrainMultiplier: 1,
  });
  const all = aggregateDifficultyContracts(
    [...catalog.keys(), "bitter_cold", "missing"],
    catalog,
  );
  assert.equal(all.heat, 11);
  assert.equal(all.rewardMultiplier, 2);
  assert.equal(all.enemyWindupMultiplier, 0.85);
  assert.equal(all.campHealingMultiplier, 0);
  assert.equal(all.fuelLossOnHit, 4);
  assert.equal(all.hungerDrainMultiplier, 1.3);
  assert.equal(all.iceOnDeath, true);

  const extra = {
    id: "extra",
    name: "Extra",
    desc: "Test combination",
    heat: 1,
    rewardBonus: 0.2,
    effects: { fuelDrainMultiplier: 1.5, extinguishedDamageIntervalSec: 2 },
  };
  const custom = new Map(catalog).set(extra.id, extra);
  const totals = aggregateDifficultyContracts(
    ["extra", "bitter_cold"],
    custom,
  );
  assert.equal(totals.heat, 4);
  assert.equal(totals.rewardMultiplier, 1.45);
  assert.equal(totals.extinguishedDamageIntervalSec, 2);
  assert.ok(Math.abs(totals.fuelDrainMultiplier - 2.1) < 1e-9);
});

test("Bitter Cold speeds up natural fuel drain and deals recurring damage while an empty torch is outside the camp", () => {
  const spot = fieldSpot();
  const standard = equipped([]);
  const harsh = equipped(["bitter_cold"]);
  assert.equal(
    buildHudModel(standard, sys).extinguishedTorchHurts,
    undefined,
  );
  assert.equal(buildHudModel(harsh, sys).extinguishedTorchHurts, true);
  for (const run of [standard, harsh]) {
    Object.assign(run.hero, { x: spot.x, y: spot.y, light: 50, hp: 7 });
    run.regionId = spot.regionId;
    run.phase = "night";
    tickSurvival(run, sys, 1, []);
  }
  const baseline = 50 - standard.hero.light;
  assert.ok(baseline > 0);
  assert.ok(Math.abs(50 - harsh.hero.light - baseline * 1.4) < 1e-9);

  const events: GameEvent[] = [];
  for (const run of [standard, harsh]) {
    run.phase = "day";
    run.hero.light = 0;
    tickSurvival(run, sys, 2.25, events);
    assert.equal(run.hero.hp, 7);
    tickSurvival(run, sys, 0.25, events);
  }
  assert.equal(standard.hero.hp, 7);
  assert.equal(harsh.hero.hp, 6);
  tickHeroTimers(harsh, 2.5);
  tickSurvival(harsh, sys, 2.5, events);
  assert.equal(harsh.hero.hp, 5);
  assert.equal(
    events.filter(
      ({ type, payload }) => type === EVT.hit && payload.cause === "darkness",
    ).length,
    2,
  );
  Object.assign(harsh.hero, {
    x: sys.world.campfire.x,
    y: sys.world.campfire.y,
  });
  tickHeroTimers(harsh, 2.5);
  tickSurvival(harsh, sys, 2.5, events);
  assert.ok(harsh.hero.light > 0);
  assert.equal(harsh.hero.hp, 5);
  assert.equal(harsh.hero.darknessDamageSec, 0);
});

test("Lone Flame suppresses camp rest and Brittle Torch applies only to an actual combat hit", () => {
  const standard = equipped([]);
  const harsh = equipped(["lone_flame", "brittle_torch", "restless_hunger"]);
  for (const run of [standard, harsh]) {
    Object.assign(run.hero, {
      x: sys.world.campfire.x,
      y: sys.world.campfire.y,
      hp: 2,
      hunger: 90,
    });
    tickSurvival(run, sys, 7, []);
  }
  assert.equal(standard.hero.hp, 3);
  assert.equal(harsh.hero.hp, 2);
  assert.ok(
    Math.abs(90 - harsh.hero.hunger - 1.3 * (90 - standard.hero.hunger - 5)) <
      1e-9,
  );
  harsh.hero.light = 6;
  assert.ok(damageHero(harsh, sys, 1, [], "snow_weasel"));
  assert.equal(harsh.hero.light, 2);
  assert.equal(damageHero(harsh, sys, 1, [], "snow_weasel"), false);
  assert.equal(harsh.hero.light, 2);
  tickHeroTimers(harsh, 5);
  assert.ok(damageHero(harsh, sys, 1, [], "darkness"));
  assert.equal(harsh.hero.light, 2);
});

test("Shadow Frenzy shortens ordinary, legacy and boss windups and freezes one tile at death", () => {
  const spot = fieldSpot();
  for (const enemyId of ["snow_weasel", "coal_shade", "beacon_keeper"]) {
    const timings = [];
    for (const ids of [[], ["shadow_frenzy"]]) {
      const run = equipped(ids);
      Object.assign(run.hero, { x: spot.x, y: spot.y, light: 0 });
      run.regionId = spot.regionId;
      run.enemiesById = {};
      const enemy = addTestEnemy(run, sys, enemyId, {
        x: spot.x + 20,
        y: spot.y,
        targetId: "player",
        phase: "chase",
      });
      const events: GameEvent[] = [];
      for (
        let frame = 0;
        frame < 80 && !events.some((e) => e.type === EVT.windup);
        frame++
      ) {
        updateEnemies(run, sys, 0.016, events);
      }
      const cue = events.find((e) => e.type === EVT.windup);
      assert.equal(typeof cue?.payload.seconds, "number", enemyId);
      timings.push(cue?.payload.seconds as number);
      if (enemyId === "beacon_keeper") {
        const def = sys.data.enemies.get(enemyId);
        assert.ok(def);
        const factor = difficultyModifiers(run).enemyWindupMultiplier;
        const tell = bossEnemyWindup(enemy, def, factor);
        assert.ok(tell);
        assert.equal(
          tell.move.windupSec,
          bossPattern(def, 0).moves[0].windupSec * factor,
        );
      }
      const x = Math.floor(spot.x / tile);
      const y = Math.floor(spot.y / tile);
      Object.assign(enemy, { x: spot.x, y: spot.y });
      run.elements.scorch(x, y, 2, runTerrain(run, sys), events);
      defeatEnemy(run, sys, enemy, events, false);
      assert.equal(
        run.elements.surfaceAt(x, y, false),
        ids.length ? "ice" : "scorched",
      );
      assert.equal(run.elements.surfaceAt(x + 1, y, false), undefined);
    }
    assert.ok(Math.abs(timings[1] - timings[0] * 0.85) < 1e-9, enemyId);
  }
});

test("settlement applies the combined bonus once and portable saves preserve the selected contracts and reward base", () => {
  const run = equipped(["bitter_cold", "shadow_frenzy"]);
  const meta = emptyMeta();
  const kill = makeEvent(EVT.enemyDefeated, 0, 0, { enemyId: "snow_weasel" });
  const craft = makeEvent(EVT.craftDone, 0, 0, { recipeId: "cook_ration" });
  const smelt = makeEvent(EVT.craftDone, 0, 0, { recipeId: "smelt_iron" });
  const end = makeEvent(EVT.runEnded, 0, 0, { status: "dead" });
  applyRunEventsToMeta(meta, run, [kill, kill, kill, craft, smelt]);
  assert.equal(meta.progress.totalKills, 3);
  assert.equal(meta.progress.totalConsumablesCrafted, 1);

  const storage = createMemoryStorage();
  assert.ok(saveRun(storage, run, sys).ok);
  const portable = exportRunSave(storage, sys);
  assert.equal(typeof portable, "string");
  const imported = createMemoryStorage();
  assert.ok(importRunSave(imported, portable as string, sys).ok);
  const saved = loadRun(imported, sys).snapshot;
  assert.ok(saved);
  const resumed = createRun(
    { systems: sys, difficultyContractIds: ["lone_flame"] },
    saved,
  );
  assert.deepEqual(contractArchive(resumed), {
    ids: ["bitter_cold", "shadow_frenzy"],
    kills: 3,
    consumables: 1,
  });
  assert.equal(difficultyModifiers(resumed).rewardMultiplier, 1.5);
  applyRunEventsToMeta(meta, resumed, [kill, craft, end]);
  assert.equal(meta.progress.totalKills, 6);
  assert.equal(meta.progress.totalConsumablesCrafted, 3);
  assert.equal(
    applyRunEventsToMeta(meta, resumed, [kill, craft, end]).changed,
    false,
  );
  assert.equal(meta.progress.totalKills, 6);
  assert.equal(meta.progress.totalConsumablesCrafted, 3);

  const old = createMemoryStorage();
  assert.ok(saveRun(old, equipped([]), sys).ok);
  const encoded = old.getItem(sys.data.balance.storage.runKey);
  assert.ok(encoded);
  assert.equal(
    Object.hasOwn(JSON.parse(encoded), "difficultyContracts"),
    false,
  );
  const standard = loadRun(old, sys).snapshot;
  assert.ok(standard);
  assert.equal(difficultyModifiers(standard).rewardMultiplier, 1);
});

test("unknown contract IDs and invalid counts in save metadata do not affect the run", () => {
  const run = equipped([]);
  restoreDifficultyContracts(run, catalog, {
    ids: ["brittle_torch", "brittle_torch", 7, "missing"],
    kills: -2,
    consumables: 1.5,
  });
  assert.deepEqual(contractArchive(run), {
    ids: ["brittle_torch"],
    kills: 0,
    consumables: 0,
  });
});
