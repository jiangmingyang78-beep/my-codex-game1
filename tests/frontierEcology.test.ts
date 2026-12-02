import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { activeFrontierVisits, createFrontierWildlife } from "@/survival/frontierWildlife";
import { frontierGrowth, frontierHabitat, wildlifeForages } from "@/systems/survival/frontierEcology";
import { createPlantRegistry, spawnPlant, tickPlants } from "@/systems/survival/plantSystem";
import { FIRST_FRONTIER_BIOME } from "@/systems/survival/survivalBiomes";
import { createSurvivalWorld } from "@/systems/survival/survivalWorldGen";
import { it } from "./fixtures/it";

it("Generation 4 retains its terrain, landmarks, animal anchors and resource layout", () => {
  const world = createSurvivalWorld(42, 1, true, 4);
  const sample = [world.encounters, ...[[0,0],[-4,3],[3,-3]].map(([x,y]) => world.getChunk(x,y))];
  assert.equal(createHash("sha256").update(JSON.stringify(sample)).digest("hex"),
    "2de547cdd4704e65deb0965d7bcd5eda4a0b26eb8c0acd2267e04e971c2a6945");
});

it("Each frontier biome has a named site and suitable wildlife territory", () => {
  const world = createSurvivalWorld(42);
  for (const [index, id] of ["reedwater_jetty", "sporewatch_garden", "glasswind_quarry"].entries()) {
    const site = world.encounters.find((piece) => piece.templateId === id)!;
    const expected = FIRST_FRONTIER_BIOME + index;
    assert.equal(world.getTileMeta(site.x, site.y).biomeId, expected);
    assert.ok(world.getTileMeta(site.trigger.x, site.trigger.y).reservation);
  }
  const habitats = new Set();
  for (let cy = -6; cy <= 6; cy++) for (let cx = -6; cx <= 6; cx++) {
    for (const anchor of world.getChunk(cx,cy).anchors) {
      if (anchor.kind !== "nest") continue;
      const id = world.getTileMeta(anchor.x, anchor.y).biomeId;
      habitats.add(id);
      if (id === FIRST_FRONTIER_BIOME) assert.ok([[1,0], [-1,0],[0,1],[0,-1]]
        .some(([x,y]) => world.getTileMeta(anchor.x+x, anchor.y+y).tile === 5));
    }
  }
  for (const offset of [0,1,2]) assert.ok(habitats.has(FIRST_FRONTIER_BIOME + offset));
});

it("Rain draws a frog to mature reeds and accelerates nearby shoots until the source is harvested", () => {
  const delta = frontierHabitat(FIRST_FRONTIER_BIOME)!;
  const rain = { weatherId: "heavy_rain", autoWater: true };
  const clear = { weatherId: "clear", autoWater: false };
  const plants = createPlantRegistry();
  const mature = spawnPlant(plants, delta.forage, 2, 0, {stage: 2})!;
  const juvenile = spawnPlant(plants, delta.forage, 2, 1)!;
  const cell = (pt: {x:number; y:number}) => ({x: Math.floor(pt.x / 16), y: Math.floor(pt.y / 16)});
  const behavior = createFrontierWildlife({cultivatedAt: (x:number,y:number) => plants.get(`${x},${y}`)}, {ecologyBiome: () => delta, clearAt: () => true, worldCell: cell});
  const frog = {home:{x:8,y:8}, x:8,y:8,habitat:delta};
  behavior.step(frog, delta, 1, 0, clear, "day");
  assert.equal(frog.x, 8);
  behavior.step(frog, delta, 1, 1, rain, "day");
  assert.equal(frog.x, 40);
  const at = {x:2,y:1};
  const visits = activeFrontierVisits([frog], cell);
  const multiplier = frontierGrowth(delta, juvenile.plantId, rain, at, visits);
  assert.ok(multiplier > delta.growth);
  tickPlants(plants, 1, rain, [], 16, undefined, () => multiplier);
  assert.equal(juvenile.growthSec, 1.35 * multiplier);
  mature.stage = 1;
  behavior.step(frog, delta, 1, 2, rain, "day");
  assert.equal(frontierGrowth(delta, juvenile.plantId, rain, at, activeFrontierVisits([frog], cell)), delta.growth);
  const hollow = frontierHabitat(FIRST_FRONTIER_BIOME + 1)!;
  const ridge = frontierHabitat(FIRST_FRONTIER_BIOME + 2)!;
  assert.ok(wildlifeForages(hollow, clear, "dusk"));
  assert.ok(!wildlifeForages(hollow, clear, "day"));
  assert.ok(wildlifeForages(ridge, clear, "day"));
  assert.ok(!wildlifeForages(ridge, rain, "day"));
});
