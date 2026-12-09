import { chooseOre, spatialTier } from "../core/spatialGradient.ts";
import ecologyArt from "../data/survivalEcologyArt.json";
import { createSurvivalPlantStages } from "../game/textures/survivalPlantStages.ts";
import { createSurvivalRockArt } from "../game/textures/survivalRockArt.ts";
import { frontierHabitat } from "../systems/survival/frontierEcology.ts";
import { tileKey } from "../systems/survival/plantSystem.ts";
import {
  COAL_VEIN,
  SURVIVAL_BIOMES,
  SURVIVAL_CAMP,
  survivalCellKey as cellKey,
  insideSurvivalCamp as insideCamp,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import { seededValue } from "../systems/survival/survivalNoise.ts";
import { FEATURE } from "../systems/survival/survivalPasses.ts";
import { resolveEcologyBiome } from "../systems/survival/survivalWorldGen.ts";
import { PLANT_TEXTURE_DEFS } from "../vfx/plantTextures.js";
import { pixelArt } from "./colorAndPixelArt.js";
import { itemArt } from "./itemSprites.js";
import { makeCanvas } from "./terrainSprites.js";

export function createEcologyContent(deps) {
  const { defineContentGroup, terrainContent, oreSheet, rockSheet } = deps;
  const wildPlants = defineContentGroup(
    "wildPlant",
    structuredClone(ecologyArt.wildPlant),
  );

  const wildSpecies = defineContentGroup(
    "creature",
    structuredClone(ecologyArt.creature),
  );

  const oreTypes = defineContentGroup("vein", structuredClone(ecologyArt.vein));

  const rockArt = createSurvivalRockArt(
    oreTypes,
    pixelArt,
    makeCanvas,
    oreSheet,
    rockSheet,
  );
  Object.assign(itemArt, rockArt.icons);
  const plantArt = Object.fromEntries(
    Object.entries(wildPlants).map(([key, plant]) => [
      key,
      pixelArt(
        plant.art,
        { b: "#604b40", c: "#5a8953", l: plant.color },
        4,
        5,
        0,
        "pad",
      ),
    ]),
  );
  const cultivatedPlantArt = Object.fromEntries(
    PLANT_TEXTURE_DEFS.map((def) => [
      def.key.slice("plant:".length),
      pixelArt(def.pattern, def.palette, def.anchorX, def.anchorY),
    ]),
  );
  const cultivatedPlantStages = createSurvivalPlantStages(
    PLANT_TEXTURE_DEFS,
    pixelArt,
  );
  const wildAnimalArt = Object.fromEntries(
    Object.values(wildSpecies).map((animal) => [
      animal.contentId,
      pixelArt(
        animal.art,
        { b: animal.color, a: "#453a41", l: "#e5d4b9", e: "#191e26" },
        4,
        6,
        0,
        "pad",
      ),
    ]),
  );
  const wildSpeciesById = new Map(
    Object.values(wildSpecies).map((animal) => [animal.contentId, animal]),
  );

  const terrainResources = {
    [terrainContent[0].id]: {
      product: "wood",
      count: 3,
      hits: 3,
      tool: "axe",
      action: "Cut down the trees",
    },
    [terrainContent[6].id]: {
      product: "stone",
      count: 2,
      hits: 2,
      tool: "pick",
      action: "Quarrying",
    },
    [terrainContent[COAL_VEIN].id]: {
      product: "coal",
      count: 2,
      hits: 3,
      tool: "pick",
      action: "Dig coal",
    },
  };

  return {
    wildPlants,
    wildSpecies,
    oreTypes,
    rockArt,
    plantArt,
    cultivatedPlantArt,
    cultivatedPlantStages,
    wildAnimalArt,
    wildSpeciesById,
    terrainResources,
  };
}

export function createEcologyQueries(deps, content) {
  const { getState, biomeAt, terrainTile, containsTile, terrainContent } = deps;
  const { wildPlants, wildSpecies, oreTypes } = content;
  const cultivatedAt = (tx, ty) =>
    getState().plantRegistry.get(tileKey(tx, ty));
  const ecologyBiome = (x, y, biome = biomeAt(x, y)) =>
    resolveEcologyBiome(x, y, biome);

  function habitatSummary(biome) {
    const names = biome.veins.map((key) => oreTypes[key].name);
    if (biome.coal) names.push(terrainContent[COAL_VEIN].name);
    names.unshift(wildSpecies[biome.animal].name, wildPlants[biome.plant].name);
    const habitat = frontierHabitat(SURVIVAL_BIOMES.indexOf(biome));
    return habitat
      ? `${names.join(" · ")}. ${habitat.hint}`
      : names.join(" · ");
  }

  function wildPlantAt(
    x,
    y,
    tile = terrainTile(x, y),
    biome = undefined,
    showRegrowth = false,
  ) {
    const { mode, survival, seededWorld } = getState();
    if (
      mode !== "survival" ||
      !survival ||
      solidTerrain(tile) ||
      !containsTile(x, y)
    )
      return null;
    const feature = seededWorld?.getTileMeta(x, y).feature;
    if (insideCamp(x, y) && feature !== FEATURE.berry) return null;
    if (
      seededWorld
        ? feature !== FEATURE.berry && feature !== FEATURE.forage
        : seededValue(survival.seed ?? 0, x, y, 41) >= 0.09
    )
      return null;
    const id = cellKey(x, y);
    if (
      survival.builds[id] ||
      survival.plots[id] ||
      cultivatedAt(x, y) ||
      (!showRegrowth && survival.wildPlantTimers[id] > survival.age)
    )
      return null;
    return feature === FEATURE.berry
      ? "berry"
      : ecologyBiome(x, y, biome).plant;
  }

  function veinAt(x, y, tile = terrainTile(x, y), biome = undefined) {
    const { mode, survival } = getState();
    if (mode !== "survival" || !survival || tile !== 6 || insideCamp(x, y))
      return null;
    const roll = seededValue(survival.seed ?? 0, x, y, 42);
    return chooseOre(
      ecologyBiome(x, y, biome).veins,
      roll,
      spatialTier({ x, y }, SURVIVAL_CAMP, "survival"),
    );
  }

  const rockMaterial = (x, y, tile, biome) =>
    tile === COAL_VEIN ? "coal" : (veinAt(x, y, tile, biome) ?? "stone");

  return {
    cultivatedAt,
    ecologyBiome,
    habitatSummary,
    wildPlantAt,
    veinAt,
    rockMaterial,
  };
}
