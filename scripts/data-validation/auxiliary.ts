import type { GameData } from "@/core/dataTypes";
import type { dataFiles } from "@/core/gameData";
import { readBundleGroups } from "@/core/schemas/bundles";
import { type Check, boolean, count, invalid, list, number, oneOf, optional, ratio, record, shape, string } from "@/core/schemaChecks";
import {
  type ReadHeroSheet,
  validateEquipmentIcons,
  validateHeroSheets,
  validateLandmarks,
  validateSpriteArt,
  validateTrailArt,
} from "./art";
import {
  validateAtmosphere,
  validateCombatFeel,
  validateSounds,
} from "./feedback";
import {
  validateAdventureGear,
  validateElements,
  validateSurvivalConfig,
  validateTension,
} from "./gameplay";
import { hex, idIn } from "./checks";
import { validateInkAbility } from "./ink-ability";
import { validateOmenPerks, validateOmenReadings } from "./omens";
import { validateParticles } from "./particles";
import {
  validateAnimationFrames,
  validateEcologyArt,
  validateQuarryArt,
  validateRockArt,
  validateSurvivalSprites,
  validateTerrainArt,
} from "./survival-art";
import { validateSurvivalFacilities } from "./automation";
import { validateEncounterLevels, validateWorldOverrides } from "./world";

export function validateAuxiliaryData(
  tables: ReadonlyMap<string, unknown>,
  data: GameData,
  files: typeof dataFiles,
  readHeroSheet: ReadHeroSheet,
) {
  const catalog = new Map<string, Set<string>>();
  for (const section of Object.values(files.survivalCatalog)) {
    for (const [, group, key] of section) {
      const entries = catalog.get(group) ?? new Set<string>();
      entries.add(key);
      catalog.set(group, entries);
    }
  }

  const checks: Record<string, Check> = {
    "adventureGear.json": (v, p) => validateAdventureGear(v, p, catalog),
    "adventureLandmarks.json": (v, p) => validateLandmarks(v, p, data),
    "atmospherePresets.json": validateAtmosphere,
    "combatFeelPresets.json": validateCombatFeel,
    "bundles.json": (v, p) => { readBundleGroups(v, catalog.get("stock") ?? new Set(), catalog.get("build") ?? new Set(), p); },
    "elements.json": validateElements,
    "encounterLevels.json": validateEncounterLevels,
    "equipmentIcons.json": (v, p) => validateEquipmentIcons(v, p, data),
    "heroSprites.json": (v, p) => validateHeroSheets(v, p, data, readHeroSheet),
    "inkAbility.json": validateInkAbility,
    "omenReadings.json": validateOmenReadings,
    "omenRules.json": validateOmenPerks,
    "spriteArt.json": validateSpriteArt,
    "survivalAnimationFrames.json": validateAnimationFrames,
    "survivalConfig.json": (v, p) =>
      validateSurvivalConfig(v, p, catalog, data, files),
    "survivalFacilities.json": (v, p) => {
      const config = record(tables.get("survivalConfig.json"), "survivalConfig.json");
      validateSurvivalFacilities(v, p, new Set(Object.keys(record(config.plans, "survivalConfig.json.plans"))), files);
    },
    "survivalEcologyArt.json": (v, p) => validateEcologyArt(v, p, catalog),
    "survivalFrontier.json": (value, path) => {
      const ref = (group: string) => idIn(catalog.get(group) ?? new Set<string>());
      const plant = idIn(new Set(files.plants.plants.map(({id}) => id)));
      list(shape({
        name: string, floor: count, land: hex, detail: hex, map: hex,
        tree: ratio, rock: ratio, lake: ratio, fertile: boolean, coal: optional(boolean),
        plant: ref("wildPlant"), animal: ref("creature"), veins: list(ref("vein"), 1),
        flora: list(plant, 1), forage: plant, hint: string, accent: hex,
        activity: oneOf("rain", "afterDusk", "clearDay"), ground: oneOf("swamp", "soil"),
        growth: number(1, 2),
      }), 3, 3)(value, path);
    },
    "survivalParticles.json": validateParticles,
    "survivalQuarryArt.json": validateQuarryArt,
    "survivalRockArt.json": (v, p) => validateRockArt(v, p, catalog),
    "survivalSfx.json": validateSounds,
    "survivalSprites.json": validateSurvivalSprites,
    "survivalTerrain.json": validateTerrainArt,
    "tensionDirector.json": (v, p) => validateTension(v, p, data),
    "trailTransitionArt.json": validateTrailArt,
    "worldOverrides.json": (v, p) => validateWorldOverrides(v, p, data),
  };
  for (const [name, check] of Object.entries(checks)) {
    if (!tables.has(name)) invalid(name, "missing auxiliary table");
    check(tables.get(name), name);
  }
  return Object.keys(checks).length;
}
