import ecologyArt from "../data/survivalEcologyArt.json";
import { createSurvivalPlantStages } from "../game/textures/survivalPlantStages.ts";
import { createSurvivalRockArt } from "../game/textures/survivalRockArt.ts";
import { COAL_VEIN } from "../systems/survival/survivalBiomes.ts";
import { PLANT_TEXTURE_DEFS } from "../vfx/plantTextures.js";
import { pixelArt } from "./colorAndPixelArt.js";
import { itemArt } from "./itemSprites.js";
import { makeCanvas } from "./terrainSprites.js";

export function createEcologyContent(deps) {
  const { defineContentGroup, terrainContent, oreSheet } = deps;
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
  for (const [id, art] of Object.entries({
    fusang_sapling: "ember_birch",
    dushuo_peach: "ember_birch",
    parijata_tree: "frost_pine",
    ashvattha_banyan: "ember_birch",
    shinboku_cedar: "frost_pine",
    kodama_cedar: "frost_pine",
  }))
    cultivatedPlantArt[id] = cultivatedPlantArt[art];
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
