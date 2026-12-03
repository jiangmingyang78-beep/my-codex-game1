import { chooseOre, spatialTier } from "../core/spatialGradient.ts";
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

export function createEcologyQueries(deps, content) {
  const { getState, biomeAt, terrainTile, containsTile, terrainContent } = deps;
  const { wildPlants, wildSpecies, oreTypes } = content;
  function cultivatedAt(tx, ty) {
    return getState().plantRegistry.get(tileKey(tx, ty));
  }

  function ecologyBiome(x, y, biome = biomeAt(x, y)) {
    return resolveEcologyBiome(x, y, biome);
  }

  function habitatSummary(biome) {
    const names = biome.veins.map((key) => oreTypes[key].name);
    if (biome.coal) names.push(terrainContent[COAL_VEIN].name);
    names.unshift(wildSpecies[biome.animal].name, wildPlants[biome.plant].name);
    const habitat = frontierHabitat(SURVIVAL_BIOMES.indexOf(biome));
    return habitat
      ? `${names.join(" · ")}. ${habitat.hint}`
      : names.join(" · ");
  }

  function wildPlantAt(x, y, tile = terrainTile(x, y), biome = undefined) {
    const { mode, survival, seededWorld } = getState();
    if (
      mode !== "survival" ||
      !survival ||
      solidTerrain(tile) ||
      !containsTile(x, y)
    ) {
      return null;
    }
    const feature = seededWorld?.getTileMeta(x, y).feature;
    if (insideCamp(x, y) && feature !== FEATURE.berry) return null;
    if (
      seededWorld
        ? feature !== FEATURE.berry && feature !== FEATURE.forage
        : seededValue(survival.seed ?? 0, x, y, 41) >= 0.09
    ) {
      return null;
    }
    const id = cellKey(x, y);
    if (
      survival.builds[id] ||
      survival.plots[id] ||
      cultivatedAt(x, y) ||
      survival.wildPlantTimers[id] > survival.age
    ) {
      return null;
    }
    return feature === FEATURE.berry
      ? "berry"
      : ecologyBiome(x, y, biome).plant;
  }

  function veinAt(x, y, tile = terrainTile(x, y), biome = undefined) {
    const { mode, survival } = getState();
    if (mode !== "survival" || !survival || tile !== 6 || insideCamp(x, y)) {
      return null;
    }
    const roll = seededValue(survival.seed ?? 0, x, y, 42);
    const { veins } = ecologyBiome(x, y, biome);
    return chooseOre(
      veins,
      roll,
      spatialTier({ x, y }, SURVIVAL_CAMP, "survival"),
    );
  }

  function rockMaterial(x, y, tile, biome) {
    return tile === COAL_VEIN ? "coal" : (veinAt(x, y, tile, biome) ?? "stone");
  }

  return {
    cultivatedAt,
    ecologyBiome,
    habitatSummary,
    wildPlantAt,
    veinAt,
    rockMaterial,
  };
}
