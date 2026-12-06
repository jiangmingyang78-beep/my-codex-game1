import assert from "node:assert/strict";
import { test } from "node:test";
import { readAnchorCompass } from "@/core/anchorCompass";
import { adventureTileAttributes, assessHarvest, mineralAttributes, resolveElementReaction } from "@/core/elementAttributes";
import { ElementGrid, elementalRules } from "@/core/elementGrid";
import { validateGameData } from "@/core/dataValidator";
import { dataFiles } from "@/core/gameData";
import { nextRandom } from "@/core/rng";
import { createRun } from "@/core/run";
import { createSystems } from "@/core/systems";
import { chooseOre, lootProbability, rarityWeight, spatialScale, spatialTier } from "@/core/spatialGradient";
import { adventureEnemyDefinition } from "@/core/spatialEncounters";
import { sanitizeRunState } from "@/core/snapshot";
import { defeatEnemy } from "@/systems/combat/loot";
import { createWeatherState, getWeatherModifiers } from "@/systems/survival/weatherSystem";

const climate = (id: string) => ({ ...createWeatherState(42), weatherId: id, previousWeatherId: id });
const dry = getWeatherModifiers(climate("clear"));
const terrain = (profile: (x: number, y: number) => string) => ({
  attributes: (x: number, y: number) => adventureTileAttributes(profile(x, y)),
  fireproof: () => false,
  flammable: () => false,
  snowy: () => false,
});

test("rain extinguishes an active cell and removes its fire light on one reaction step", () => {
  const grid = new ElementGrid(16, 42);
  const wood = terrain(() => "tree");
  const events = [];
  assert.ok(grid.ignite(0, 0, wood, events));
  const rain = getWeatherModifiers(climate("heavy_rain"));
  grid.advance(elementalRules.stepSec, rain, wood, events);
  assert.equal(grid.at(0, 0)?.burning, 0);
  assert.deepEqual([...grid.lights], []);
  assert.equal(events.at(-1)?.payload.surface, "scorched");
  const candidate = adventureTileAttributes("tree");
  assert.ok(resolveElementReaction(candidate, 0, 1, 0).flammability < resolveElementReaction(candidate, 0, 0, 0).flammability);
});

test("heat from a burning tile melts conductive ice into water", () => {
  const grid = new ElementGrid(16, 42);
  const cells = terrain((x, y) => x === 1 && y === 0 ? "ice" : "tree");
  const events = [];
  assert.ok(grid.ignite(0, 0, cells, events));
  grid.advance(elementalRules.stepSec, dry, cells, events);
  assert.equal(grid.surfaceAt(1, 0, true), "water");
  assert.ok(events.some((event) => event.type === "element.steam" && event.payload.tx === 1));
  const ice = adventureTileAttributes("ice");
  assert.equal(resolveElementReaction({ ...ice, conductivity: 0 }, 0, 0, 100).melts, false);
  const nakedGround = terrain(() => "floor");
  const surface = new ElementGrid(16, 42);
  surface.freeze(1, 0, nakedGround, []);
  assert.equal(surface.surfaceAt(1, 0, false), "ice");
  assert.ok(surface.ignite(0, 0, nakedGround, []));
  surface.advance(elementalRules.stepSec, dry, nakedGround, []);
  assert.equal(surface.surfaceAt(1, 0, false), "water");
});

test("the same hardness rule governs access and work time", () => {
  assert.equal(assessHarvest("pick", mineralAttributes("frostOre")).allowed, false);
  assert.equal(assessHarvest("copperPick", mineralAttributes("frostOre")).allowed, true);
  assert.ok(assessHarvest("copperPick", mineralAttributes("copper")).timeMultiplier < assessHarvest("pick", mineralAttributes("copper")).timeMultiplier);
});

test("adjacent saturation suppresses flame without requiring rain", () => {
  const tree = adventureTileAttributes("tree");
  assert.equal(resolveElementReaction(tree, 0, 1, 0).extinguished, true);
});

test("distance and depth raise continuous enemy, ore and loot curves", () => {
  const origin = { x: 0, y: 0 };
  const close = spatialTier(origin, origin, "adventure");
  const mid = spatialTier({ x: 65, y: 0 }, origin, "adventure");
  const far = spatialTier({ x: 180, y: 0 }, origin, "adventure");
  assert.equal(close, 1);
  assert.ok(mid > 1 && mid < 5 && !Number.isInteger(mid));
  assert.equal(far, 5);
  assert.equal(spatialTier(origin, origin, "adventure", 5), far);
  for (const kind of ["health", "attack", "awareness"] as const)
    assert.ok(spatialScale(kind, far) > spatialScale(kind, mid));
  assert.ok(rarityWeight("spore_cap", far, "loot") > rarityWeight("spore_cap", close, "loot"));
  assert.ok(lootProbability(0.25, "spore_cap", far) > lootProbability(0.25, "spore_cap", close));
  assert.equal(lootProbability(1, "spore_cap", far), 1);
  assert.equal(lootProbability(0, "spore_cap", far), 0);
  assert.equal(chooseOre(["clay", "frostOre"], 0.3, close), "clay");
  assert.equal(chooseOre(["clay", "frostOre"], 0.3, far), "frostOre");
});

test("scaled resident health survives the normal save reader and compass signal strengthens toward the beacon", () => {
  const sys = createSystems();
  const run = createRun({ seed: 42, systems: sys, runId: "gradient" });
  const enemy = Object.values(run.enemiesById).find((entry) => entry.enemyId === "beacon_keeper")!;
  const def = sys.data.enemies.get(enemy.enemyId)!;
  assert.equal(enemy.hp, adventureEnemyDefinition(sys, enemy, def).maxHp);
  assert.ok(enemy.hp > def.maxHp);
  const restored = sanitizeRunState(JSON.parse(JSON.stringify(run)), sys);
  assert.equal(restored.enemiesById[enemy.id].hp, enemy.hp);
  assert.equal(readAnchorCompass(run, sys), undefined);
  run.inventory.anchor_compass = 1;
  const distant = readAnchorCompass(run, sys)!;
  const beacon = sys.world.objects.get(sys.data.worldObjects.finalBeaconId)!;
  assert.equal(distant.title, sys.data.regions.get(beacon.regionId)?.name);
  run.hero.x = beacon.x - sys.world.tileSize;
  run.hero.y = beacon.y;
  const near = readAnchorCompass(run, sys)!;
  assert.equal(near.bearingDeg, 90);
  assert.equal(near.distanceTiles, 1);
  assert.ok(near.signal > distant.signal);
});

test("the live loot roll uses the enemy's position for the same seeded draw", () => {
  const base = createSystems();
  const type = "snow_weasel";
  const definition = base.data.enemies.get(type)!;
  const enemies = new Map(base.data.enemies);
  enemies.set(type, { ...definition, drops: [{ itemId: "spore_cap", count: 1, probability: 0.25 }] });
  const sys = { ...base, data: { ...base.data, enemies } };
  const seed = Array.from({ length: 100 }, (_, index) => index).find((index) => {
    const draw = nextRandom(index).value;
    return draw > 0.25 && draw < lootProbability(0.25, "spore_cap", 5);
  });
  assert.notEqual(seed, undefined);
  const roll = (position: { x: number; y: number }) => {
    const run = createRun({ seed: 42, systems: sys, runId: "loot" });
    run.rngState = seed!;
    const enemy = Object.values(run.enemiesById).find((entry) => entry.enemyId === type)!;
    Object.assign(enemy, { x: position.x, y: position.y, nightRound: 1 });
    defeatEnemy(run, sys, enemy, [], false);
    return Object.values(run.groundLoot).map(({ itemId }) => itemId);
  };
  assert.deepEqual(roll(sys.world.campfire), []);
  assert.deepEqual(roll(sys.world.objects.get(sys.data.worldObjects.finalBeaconId)!), ["spore_cap"]);
});

test("startup permits only valid ranges, profiles, rarity references and curves", () => {
  const files = structuredClone(dataFiles);
  files.elementAttributes.profiles.wood.moisture = 1.2;
  files.spatialGradient.lootRarity.spore_cap = -0.25;
  assert.throws(() => validateGameData(files), /elementAttributes\.json\.profiles\.wood\.moisture[\s\S]*spatialGradient\.json\.lootRarity\.spore_cap/);
  files.elementAttributes.profiles.wood.moisture = 0;
  files.spatialGradient.lootRarity.spore_cap = 1;
  files.spatialGradient.curves.loot.start = 4;
  assert.throws(() => validateGameData(files), /spatialGradient\.json\.curves\.loot\.end/);
});
