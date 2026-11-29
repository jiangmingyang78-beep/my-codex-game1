import assert from "node:assert/strict";
import test from "node:test";
import { SurvivalEntityViews } from "@/game/world/SurvivalEntityViews";
import { createCampEntryTracker } from "@/systems/campCircle";
import {
  campProjects,
  donateCampMaterials,
} from "@/systems/survival/campProjects";
import {
  createPlantRegistry,
  harvestCropChain,
  spawnPlant,
} from "@/systems/survival/plantSystem";
import {
  blendCampShelter,
  coldCampApproach,
  shelterWindLevel,
} from "@/systems/survival/weatherSystem";

import { buildSurvivalWarnings } from "@/core/survivalWarnings";
import { defeatGuidance } from "@/game/session/defeatGuidance";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("camp welcome requires a cold outside-to-inside crossing and a ten-second cooldown", () => {
  const track = createCampEntryTracker();
  const circle = { x: 0, y: 0, radius: 64 };
  const sample = (x: number, now: number, cold = true) =>
    track({ x, y: 0 }, circle, cold, now);
  assert.deepEqual(sample(0, 0), { inside: true, entered: false });
  assert.equal(sample(65, 1, false).entered, false);
  assert.equal(sample(64, 2).entered, false);
  assert.equal(sample(65, 3).entered, false);
  assert.deepEqual(sample(64, 4), { inside: true, entered: true });
  assert.equal(sample(0, 5).entered, false);
  assert.equal(sample(65, 6).entered, false);
  assert.equal(sample(64, 13.99).entered, false);
  assert.equal(sample(65, 13.995).entered, false);
  assert.equal(sample(64, 14).entered, true);
});

test("extinguished and expanding fire circles never report a crossing on a stationary hero", () => {
  const track = createCampEntryTracker();
  const sample = (x: number, radius: number, now: number) =>
    track({ x, y: 0 }, { x: 0, y: 0, radius }, true, now);
  assert.deepEqual(sample(0, 0, 0), { inside: false, entered: false });
  assert.deepEqual(sample(0, 64, 1), { inside: true, entered: false });
  assert.deepEqual(sample(70, 64, 2), { inside: false, entered: false });
  assert.deepEqual(sample(70, 96, 3), { inside: true, entered: false });
  assert.deepEqual(sample(97, 96, 4), { inside: false, entered: false });
  assert.deepEqual(sample(94, 96, 5), { inside: true, entered: true });
});

test("camp temperature and wind blend, including shelter from cold nights", () => {
  assert.equal(coldCampApproach(true, false, true), true);
  assert.equal(coldCampApproach(false, true, false), true);
  assert.equal(coldCampApproach(false, true, true), false);
  const halfway = blendCampShelter(0, true, 0.15);
  assert.ok(halfway > 0 && halfway < 1);
  const sheltered = blendCampShelter(halfway, true, 1);
  assert.ok(
    shelterWindLevel(-135, sheltered) < shelterWindLevel(-135, halfway),
  );
  assert.ok(blendCampShelter(sheltered, false, 0.15) < sheltered);
});

test("a mature crop takes cardinal and diagonal neighbors within 1.5 tiles only", () => {
  const plants = createPlantRegistry();
  const spawn = (x: number, y: number, stage = 2, id = "snow_berry_bush") =>
    spawnPlant(plants, id, x, y, { stage })!;
  const center = spawn(0, 0);
  const north = spawn(0, -1);
  const diagonal = spawn(-1, -1);
  const twoTiles = spawn(-2, 0);
  const immature = spawn(1, 0, 1);
  const tree = spawn(1, 1, 2, "frost_pine");
  const wheat = { crop: "wheat", water: 12, growth: 24 };
  const picked = harvestCropChain(
    plants,
    0,
    0,
    (x, y) => (x === 0 && y === 1 ? wheat : undefined),
    () => 0,
  );
  assert.deepEqual(
    picked.map(({ x, y }) => [x, y]),
    [
      [0, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
    ],
  );
  assert.ok([center, north, diagonal].every((plant) => plant.stage === 0));
  assert.equal(twoTiles.stage, 2);
  assert.equal(immature.stage, 1);
  assert.equal(tree.stage, 2);
  assert.deepEqual(wheat, { crop: null, water: 0, growth: 0 });
  assert.deepEqual(picked.find(({ y, x }) => y === 1 && x === 0)?.drops, {
    wheat: 2,
    seed: 2,
  });
  assert.deepEqual(harvestCropChain(plants, 0, 0), []);
  assert.equal(twoTiles.stage, 2);
});

test("legacy ripe wheat can start the chain and an unripe center cannot", () => {
  const plants = createPlantRegistry();
  const berry = spawnPlant(plants, "snow_berry_bush", 5, 4, { stage: 2 })!;
  const wheat = { crop: "wheat", water: 5, growth: 23.9 };
  const plotAt = (x: number, y: number) =>
    x === 4 && y === 4 ? wheat : undefined;
  assert.deepEqual(harvestCropChain(plants, 4, 4, plotAt), []);
  assert.equal(berry.stage, 2);
  wheat.growth = 24;
  const picked = harvestCropChain(plants, 4, 4, plotAt, () => 0);
  assert.equal(picked.length, 2);
  assert.equal(berry.stage, 0);
  assert.equal(wheat.crop, null);
});

test("magnet pickups arc toward a moving target and save pending quantities exactly once", () => {
  const notes: { index: number; x: number }[] = [];
  const views = new SurvivalEntityViews(
    {
      emitCampEntered: () => {},
      emitBuildCompleted: () => {},
      emitHarvestPickup: (index, point) => notes.push({ index, x: point.x }),
    },
    () => false,
  );
  const stock = { wheat: 1 };
  let playerX = 50;
  const receive = () => {
    stock.wheat++;
  };
  views.queueHarvest(
    { x: 0, y: 10 },
    "wheat",
    3,
    () => ({ x: playerX, y: 10 }),
    receive,
  );
  assert.deepEqual(views.stockForSave(stock), { wheat: 4 });
  assert.equal(stock.wheat, 1);
  views.step(70, false);
  assert.equal(stock.wheat, 1);
  views.step(70, true);
  const visible: number[] = [];
  views.drawPickups((_id, _x, y) => visible.push(y));
  assert.ok(visible.some((y) => y < 0));
  playerX = 65;
  views.step(290, true);
  assert.deepEqual(notes, [{ index: 0, x: 65 }]);
  assert.equal(stock.wheat, 2);
  assert.deepEqual(views.stockForSave(stock), { wheat: 4 });
  views.step(50, true);
  views.step(50, true);
  assert.deepEqual(
    notes.map(({ index }) => index),
    [0, 1, 2],
  );
  assert.equal(stock.wheat, 4);
  assert.deepEqual(views.stockForSave(stock), { wheat: 4 });
});

test("a finished camp project triggers one 180 ms build spring", () => {
  let finishes = 0;
  const views = new SurvivalEntityViews(
    {
      emitCampEntered: () => {},
      emitHarvestPickup: () => {},
      emitBuildCompleted: () => {
        finishes++;
      },
    },
    () => false,
  );
  const progress = {};
  const done = (id: string) => views.buildCompleted(id, { x: 5, y: 5 });
  assert.ok(donateCampMaterials(progress, "wellhead", { wood: 1 }, done));
  assert.equal(finishes, 0);
  assert.ok(
    donateCampMaterials(
      progress,
      "wellhead",
      { ...campProjects.wellhead.cost },
      done,
    ),
  );
  assert.equal(finishes, 1);
  const spring = views.buildScale("wellhead")!;
  assert.ok(spring.scaleX > 1 && spring.scaleY < 1);
  views.step(179, false);
  assert.ok(views.buildScale("wellhead"));
  views.step(1, false);
  assert.equal(views.buildScale("wellhead"), undefined);
  assert.equal(spring.scaleX, 1);
  assert.equal(spring.scaleY, 1);
  assert.equal(
    donateCampMaterials(
      progress,
      "wellhead",
      { ...campProjects.wellhead.cost },
      done,
    ),
    false,
  );
  assert.equal(finishes, 1);
});


const sys = getTestSystems();

test("Fullness warnings distinguish low and empty, and never offer raw meat", () => {
  const state = createTestRun({ systems: sys });
  state.inventory = { raw_meat: 2 };
  state.hero.hunger = 26;
  assert.equal(buildSurvivalWarnings(state, sys).hunger, "");
  state.hero.hunger = 25;
  assert.match(buildSurvivalWarnings(state, sys).hunger, /^Low fullness: Look for berries/);
  state.hero.hunger = 0;
  assert.match(buildSurvivalWarnings(state, sys).hunger, /^Starving:/);
  state.inventory.berry = 1;
  assert.match(buildSurvivalWarnings(state, sys).hunger, /Red Berries \(slot 1\)/);
});

test("Torch warnings only apply outside firelight at night, and prefer a carried restorative", () => {
  const state = createTestRun({ systems: sys });
  state.inventory = {};
  state.hero.light = 0;
  state.hero.inFire = false;
  state.phase = "day";
  assert.equal(buildSurvivalWarnings(state, sys).torch, "");
  state.phase = "night";
  state.hero.light = 21;
  assert.equal(buildSurvivalWarnings(state, sys).torch, "");
  state.hero.light = 20;
  assert.match(buildSurvivalWarnings(state, sys).torch, /^Low torchlight: Get to a lit campfire or relay/);
  state.hero.light = 0;
  state.inventory.resin_torch = 1;
  assert.match(buildSurvivalWarnings(state, sys).torch, /^Torch out: Use Resin Torch \(slot 7\)/);
  state.hero.inFire = true;
  assert.equal(buildSurvivalWarnings(state, sys).torch, "");
});

test("Defeat guidance gives advice only when it can tie it to a supported outcome", () => {
  assert.match(defeatGuidance("dead", "hunger").advice ?? "", /quick slots/);
  assert.match(defeatGuidance("dead", "darkness").advice ?? "", /firelight/);
  assert.match(defeatGuidance("dead", "burn").cause, /flames/);
  assert.doesNotMatch(defeatGuidance("dead", "projectile").cause, /silk/);
  assert.match(defeatGuidance("storm_lost", "hunger").advice ?? "", /Ridge Beacon/);
  assert.deepEqual(defeatGuidance("won", "hunger"), { cause: "" });
  assert.deepEqual(defeatGuidance("dead", null), { cause: "You fell in the snow." });
  assert.match(defeatGuidance("dead", "hunter", "Snow Hunter").cause, /Snow Hunter/);
});
