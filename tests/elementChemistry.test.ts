import assert from "node:assert/strict";
import test from "node:test";
import {
  chemistrySpeed,
  chemistryTags,
  exposeChemistry,
} from "@/core/chemistryStatus";
import {
  adventureTileAttributes,
  chemistryRules as rules,
} from "@/core/elementAttributes";
import { ElementGrid, type ElementTerrain } from "@/core/elementGrid";
import { deserializeWorld, serializeWorld } from "@/core/rleSaveCodec";
import type { GameEvent } from "@/core/types";
import {
  getInkState,
  heroCombatPolarity,
} from "@/features/ink/sim/inkPolarity";
import { inkResonance } from "@/features/ink/sim/inkResonance";
import { toggleInkSeal } from "@/features/ink/sim/inkWorldSim";
import { breakNearbyCrystal } from "@/systems/combat/chemistryCrystal";
import { hitEnemy } from "@/systems/combat/enemyDamage";
import { collectSurvivalCrystal } from "@/survival/elementChemistry.js";
import {
  addTestEnemy,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

function field(mode: "adventure" | "survival" = "adventure", tile = "snow") {
  const grid = new ElementGrid(16);
  const events: GameEvent[] = [];
  const terrain: ElementTerrain = {
    snowy: () => tile === "snow",
    flammable: () => true,
    attributes: () => adventureTileAttributes(tile),
    fireproof: () => false,
    flowHeight: () => 0,
  };
  const input = {
    x: 0,
    y: 0,
    stage: 0,
    mode,
    terrain,
    heat: [{ x: 0, y: 0 }],
    wet: () => tile === "water",
    base: (x: number, y: number) => grid.at(x, y),
    protected: (_x: number, _y: number) => false,
  };
  return {
    grid,
    events,
    terrain,
    input,
    advance(sec = rules.stepSec) {
      if (grid.chemistry.ready(sec)) grid.chemistry.advance(input, events);
    },
  };
}

test("heat melts snow and ice, steam wets a contact and expires", () => {
  for (const tile of ["snow", "ice"]) {
    const { grid, events, input, advance } = field("adventure", tile);
    advance();
    advance();
    assert.equal(grid.surfaceAt(0, 0, false), "water");
    const phase = grid.chemistry.get(0, 0);
    assert.ok(phase && phase.steam > grid.chemistry.time);
    assert.ok(events.some((event) => event.type === "element.cue.steam_burst"));
    const actor = { hp: 10 };
    exposeChemistry(actor, grid, 0, 0, rules.stepSec, 0, false, false);
    assert.ok(chemistryTags(actor).has("status.wet"));
    assert.equal(chemistrySpeed(actor, false), 1 - rules.wetSlow);
    input.heat.length = 0;
    advance(rules.waterSec + rules.steamSec);
    exposeChemistry(actor, grid, 0, 0, rules.wetSec, 0, false, false);
    assert.ok(!chemistryTags(actor).has("status.wet"));
  }
});

test("Severed Azure flash-freezes water and old wet contacts, with shorter elite lock", () => {
  const { grid, input, advance, events } = field("adventure", "water");
  const actor = { hp: 10 };
  exposeChemistry(actor, grid, 0, 0, rules.stepSec, 0, false, true);
  input.stage = rules.frostStage;
  advance();
  assert.equal(grid.surfaceAt(0, 0, false), "ice");
  assert.ok(events.some((e) => e.type === "element.cue.flash_freeze"));
  exposeChemistry(actor, grid, 0, 0, rules.stepSec, 2, false, true);
  assert.equal(chemistrySpeed(actor, false), 0);
  const elite = {};
  exposeChemistry(elite, grid, 0, 0, rules.stepSec, 2, false, true, true);
  exposeChemistry(
    elite,
    grid,
    0,
    0,
    rules.brittleSec * rules.eliteBrittleRatio,
    2,
    false,
    true,
    true,
  );
  assert.ok(!chemistryTags(elite).has("status.brittle"));
  const carrying = { hp: 10 };
  exposeChemistry(carrying, grid, 20, 20, rules.stepSec, 0, false, true);
  exposeChemistry(carrying, grid, 20, 20, rules.stepSec, 2, false, false);
  assert.ok(chemistryTags(carrying).has("status.brittle"));
});

test("a real melee hit shatters brittle exactly once and chains on opposite polarity", () => {
  const sys = getTestSystems();
  const run = createTestRun({ systems: sys, enemiesById: {} });
  const enemy = addTestEnemy(run, sys, "coal_shade", {
    hp: 10,
    x: run.hero.x + 8,
  });
  const tx = Math.floor(run.hero.x / sys.world.tileSize);
  const ty = Math.floor(run.hero.y / sys.world.tileSize);
  run.elements.chemistry.load([[tx, ty, rules.steamSec, 0, 0, 0, 0, 0]]);
  getInkState(run).stage = 4;
  const events: GameEvent[] = [];
  enemy.chemistryStatus = {
    wet: 0,
    brittle: 1,
    iceContact: true,
    wetFrozen: false,
  };
  assert.equal(
    hitEnemy(run, sys, enemy, 1, events, undefined, run.hero, true),
    true,
  );
  assert.ok(Math.abs(enemy.hp - (10 - 1.85 * rules.shatterMultiplier)) < 1e-8);
  assert.equal(inkResonance(run).chainCount, 1);
  assert.ok(events.some((e) => e.type === "element.cue.polarity_shatter"));
  assert.ok(!chemistryTags(enemy).has("status.brittle"));
});

test("cold fire crystallizes an ice edge; Adventure pulses and Survival drops configured rewards", () => {
  for (const mode of ["adventure", "survival"] as const) {
    const { grid, terrain, events, input, advance } = field(mode);
    grid.freeze(1, 0, terrain, events);
    input.stage = rules.crystalStage;
    input.protected = (x, y) => x !== 0 || y !== 0;
    advance();
    assert.ok(events.some((e) => e.type === "element.cue.crystal_form"));
    if (mode === "survival") {
      const player = { x: 8, y: 8, hp: 6 };
      const loot = [];
      const run = { mode, survival: {}, player, elementGrid: grid };
      const deps = {
        worldCell: () => ({ x: 0, y: 0 }),
        dropGroundItems: (_at, items) => loot.push(items),
        presentElements: () => {},
        writeSave: () => {},
      };
      assert.ok(collectSurvivalCrystal(run, deps));
      assert.deepEqual(loot, [
        {
          ember_dust: rules.survival.emberReward,
          quartz: rules.survival.quartzReward,
        },
      ]);
      assert.equal(player.hp, 6);
      assert.ok(!collectSurvivalCrystal(run, deps));
    }
  }
  const sys = getTestSystems();
  const run = createTestRun({ systems: sys, enemiesById: {} });
  const size = sys.world.tileSize;
  const tx = Math.floor(run.hero.x / size);
  const ty = Math.floor(run.hero.y / size);
  run.elements.chemistry.load([[tx, ty, 0, 0, rules.crystalSec, 0, 0, 0]]);
  getInkState(run).stage = 3;
  const events: GameEvent[] = [];
  const enemy = addTestEnemy(run, sys, "snow_weasel", { hp: 10 });
  assert.ok(breakNearbyCrystal(run, sys, size, events));
  assert.equal(enemy.hp, 10 - rules.pulseDamage);
  assert.ok(enemy.thermal && enemy.thermal.chill > 0);
  assert.equal(inkResonance(run).riftCharge, rules.crystalRiftCharge);
  assert.ok(events.some((e) => e.type === "element.cue.crystal_break"));
});

test("ink chemistry overrides inversion and the seal blocks reactions", () => {
  const sys = getTestSystems();
  const run = createTestRun({ systems: sys });
  const size = sys.world.tileSize;
  const tx = Math.floor(run.hero.x / size);
  const ty = Math.floor(run.hero.y / size);
  getInkState(run).stage = 4;
  getInkState(run).inverted = true;
  run.elements.chemistry.extinguished(tx, ty);
  assert.equal(heroCombatPolarity(run, sys), "black");
  run.elements.chemistry.load([
    [tx, ty, rules.steamSec, 0, 0, 0, rules.emberSec, 0],
  ]);
  assert.equal(heroCombatPolarity(run, sys), "white");
  toggleInkSeal(run, sys, []);
  assert.equal(heroCombatPolarity(run, sys), "neutral");
  const { grid, input, advance } = field("adventure", "ice");
  input.protected = () => true;
  advance();
  assert.equal(grid.chemistry.get(0, 0), undefined);
});

test("work stays bounded with thousands of dirty tiles and preserves old and new RLE saves", () => {
  const { grid, advance } = field("survival", "ice");
  for (let x = 20; x < 3020; x++) {
    grid.chemistry.extinguished(x, -2);
    grid.chemistry.requestHeat(x, -2);
  }
  advance();
  assert.ok(
    grid.chemistry.visited > 0 &&
      grid.chemistry.visited <= rules.survival.maxCellsPerTick,
  );
  const archive = serializeWorld({}, grid.saveLayers());
  const restored = ElementGrid.fromLayers(
    [],
    deserializeWorld(archive.worldGrid),
    16,
    0,
  );
  assert.equal(restored.chemistry.polarity(0, 0), "white");
  assert.equal(
    ElementGrid.fromLayers([], {}, 16, 0).chemistry.get(0, 0),
    undefined,
  );
  const checkpoint = grid.checkpoint();
  const recovered = new ElementGrid(16);
  recovered.resume(checkpoint);
  assert.deepEqual(recovered.chemistry.checkpoint(), checkpoint.chemistry);
});

test("flash ice holds underlying water until the layer thaws", () => {
  const { grid, input, terrain, events, advance } = field("adventure", "water");
  grid.water.melt(0, 0);
  input.stage = rules.frostStage;
  advance();
  const weather = { fireDecay: 1, spreadMult: 0, snowfall: 0 };
  grid.advance(0.25, weather, terrain, events);
  assert.equal(grid.water.depthAt(1, 0), 0);
  input.stage = 0;
  input.heat.length = 0;
  advance(rules.frostSec);
  grid.advance(0.25, weather, terrain, events);
  assert.ok(grid.water.depthAt(1, 0) > 0);
});
