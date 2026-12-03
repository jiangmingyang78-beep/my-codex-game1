import config from "@/data/survivalConfig.json";
import { tileNeighborhood } from "../world/elementGrid";
import { advanceStages } from "./plantGrowth";
import type { Plant, PlantDef, PlantRegistry } from "./plantRegistry";
import {
  createPlantRegistry,
  getFertilizerDef,
  getPlantDef,
  spawnPlant,
  tileKey,
} from "./plantRegistry";
export { tickPlants } from "./plantGrowth";

export {
  canPlantAt,
  createPlantRegistry,
  getFertilizerDef,
  getPlantBySeed,
  getPlantDef,
  plantFromSeed,
  spawnPlant,
  tileKey,
} from "./plantRegistry";

export function needsPlantWater(plant: Plant | undefined): plant is Plant {
  return !!plant && !plant.stump && plant.stage < 2 && plant.wateredSec < 30;
}

export function waterPlantAt(registry: PlantRegistry, tx: number, ty: number) {
  const plant = registry.get(tileKey(tx, ty));
  if (!needsPlantWater(plant)) return false;
  plant.wateredSec = 60;
  return true;
}

type FarmPlot = { crop: string | null; water: number; growth: number };
const farmGrowthTarget = config.wheatGrowth.target;

export function ripeCrop(plot: FarmPlot | undefined): boolean {
  return !!plot?.crop && plot.growth >= farmGrowthTarget;
}

export function needsFarmWater(plot: FarmPlot | undefined): plot is FarmPlot {
  return !!plot?.crop && !ripeCrop(plot) && plot.water <= 2;
}

export function waterFarmPlot(plot: FarmPlot | undefined): boolean {
  if (!needsFarmWater(plot)) return false;
  plot.water = 21;
  return true;
}

export function fertilizePlantAt(
  registry: PlantRegistry,
  tx: number,
  ty: number,
  itemId: string,
) {
  const plant = registry.get(tileKey(tx, ty));
  const fertilizer = getFertilizerDef(itemId);
  if (!plant || plant.stump || plant.stage === 2 || !fertilizer) return null;
  const def = getPlantDef(plant.plantId)!;
  plant.growthSec = fertilizer.advanceFullStage
    ? def.stageSec[plant.stage]
    : plant.growthSec + fertilizer.instantGrowthSec;
  plant.fertilizedSec = fertilizer.durationSec;
  plant.fertilizeMult = fertilizer.growthMult;
  plant.frostProofSec = Math.max(plant.frostProofSec, fertilizer.frostProofSec);
  advanceStages(plant, def);
  return plant;
}

function rollDrops(
  entries: PlantDef["drops"],
  rng: () => number,
  drops: Record<string, number> = {},
) {
  for (const { itemId, min, max, probability } of entries) {
    if (probability < 1 && rng() >= probability) continue;
    const count = min === max ? min : min + Math.floor(rng() * (max - min + 1));
    drops[itemId] = (drops[itemId] ?? 0) + count;
  }
  return drops;
}

export function chopPlantAt(
  registry: PlantRegistry,
  tx: number,
  ty: number,
  rng = Math.random,
) {
  const key = tileKey(tx, ty);
  const plant = registry.get(key);
  if (!plant || plant.plantId === "shinboku_cedar") return null;
  const def = getPlantDef(plant.plantId)!;
  if (def.harvestMode === "gather_regrow" || plant.stage < 2) {
    const drops =
      def.harvestMode === "fell"
        ? { [def.seedItemId]: 1 }
        : rollDrops(def.digDrops ?? [], rng);
    if (plant.stage === 2) rollDrops(def.drops, rng, drops);
    registry.delete(key);
    return { plant, action: "removed", drops };
  }

  plant.hp--;
  plant.hitShakeSec = 0.22;
  if (plant.hp > 0) return { plant, action: "hit", drops: {} };
  if (plant.stump) {
    registry.delete(key);
    return {
      plant,
      action: "removed",
      drops: rollDrops(def.stumpDrops ?? [], rng),
    };
  }

  plant.stump = true;
  plant.hp = def.stumpHp!;
  return { plant, action: "felled", drops: rollDrops(def.drops, rng) };
}

function harvestPlantAt(
  registry: PlantRegistry,
  tx: number,
  ty: number,
  rng = Math.random,
) {
  const plant = registry.get(tileKey(tx, ty));
  if (!plant || plant.stage !== 2 || plant.stump) return null;
  const def = getPlantDef(plant.plantId)!;
  if (def.harvestMode !== "gather_regrow") return null;
  plant.stage = 0;
  plant.growthSec = 0;
  plant.hitShakeSec = 0.18;
  return { plant, action: "gathered", drops: rollDrops(def.drops, rng) };
}

const HARVEST_CHAIN_RADIUS_TILES = 1.5;

/** Takes only the clicked tile and its immediate radius. Each crop is harvested once. */
export function harvestCropChain(
  registry: PlantRegistry,
  tx: number,
  ty: number,
  plotAt?: (x: number, y: number) => FarmPlot | undefined,
  rng = Math.random,
) {
  const take = (x: number, y: number) => {
    if (registry.has(tileKey(x, y))) {
      const picked = harvestPlantAt(registry, x, y, rng);
      return picked && { x, y, drops: picked.drops };
    }
    const plot = plotAt?.(x, y);
    if (!plot || !ripeCrop(plot)) return null;
    plot.crop = null;
    plot.growth = 0;
    plot.water = 0;
    return { x, y, drops: { wheat: 2, seed: 2 } as Record<string, number> };
  };

  const first = take(tx, ty);
  if (!first) return [];
  const picked = [first];
  for (const [dx, dy] of tileNeighborhood) {
    if ((!dx && !dy) || dx * dx + dy * dy > HARVEST_CHAIN_RADIUS_TILES ** 2)
      continue;
    const crop = take(tx + dx, ty + dy);
    if (crop) picked.push(crop);
  }
  return picked;
}

export function isPlantSolidAt(
  registry: PlantRegistry,
  tx: number,
  ty: number,
) {
  const plant = registry.get(tileKey(tx, ty));
  return (
    plant?.stage === 2 && !plant.stump && getPlantDef(plant.plantId)!.solid
  );
}

export function* collectPlantLights(registry: PlantRegistry, tileSize: number) {
  for (const plant of registry.values()) {
    if (plant.stage !== 2 || plant.stump) continue;
    const radius = getPlantDef(plant.plantId)!.lightRadiusPx;
    if (radius)
      yield {
        x: (plant.tx + 0.5) * tileSize,
        y: (plant.ty + 0.5) * tileSize,
        radius,
        plantId: plant.plantId,
      };
  }
}

export function isPristineWildPlant(plant: Plant) {
  return (
    plant.wild &&
    !plant.stump &&
    plant.stage === 2 &&
    plant.hp === getPlantDef(plant.plantId)!.chopHp &&
    !plant.wateredSec &&
    !plant.fertilizedSec &&
    !plant.frostProofSec &&
    !plant.hitShakeSec
  );
}

export function serializePlants(registry: PlantRegistry) {
  return Array.from(registry.values(), (p) => [
    p.plantId,
    p.tx,
    p.ty,
    p.stage,
    p.growthSec,
    p.hp,
    p.stump,
    p.wateredSec,
    p.fertilizedSec,
    p.fertilizeMult,
    p.frostProofSec,
    p.hitShakeSec,
    p.wild,
  ]);
}

const nonnegative = (value: unknown, fallback = 0) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : fallback;

export function deserializePlants(raw: unknown) {
  const registry = createPlantRegistry();
  if (!Array.isArray(raw)) return registry;
  for (const row of raw) {
    if (!Array.isArray(row)) continue;
    const [
      id,
      tx,
      ty,
      stage = 0,
      growth,
      hp,
      stump,
      water,
      fertilizer,
      multiplier,
      frostProof,
      shake,
      wild,
    ] = row;
    if (
      typeof id !== "string" ||
      typeof tx !== "number" ||
      typeof ty !== "number" ||
      typeof stage !== "number"
    )
      continue;
    const plant = spawnPlant(registry, id, tx, ty, {
      stage,
      wild: wild === true,
    });
    if (!plant) continue;
    const def = getPlantDef(id)!;
    plant.stump = stump === true && def.harvestMode === "fell" && stage === 2;
    const maxHp = plant.stump ? def.stumpHp! : def.chopHp;
    plant.hp = Math.max(1, Math.min(maxHp, nonnegative(hp, maxHp)));
    plant.growthSec =
      stage < 2 ? Math.min(def.stageSec[stage], nonnegative(growth)) : 0;
    plant.wateredSec = nonnegative(water);
    plant.fertilizedSec = nonnegative(fertilizer);
    plant.fertilizeMult =
      plant.fertilizedSec > 0 ? Math.max(1, nonnegative(multiplier, 1)) : 1;
    plant.frostProofSec = nonnegative(frostProof);
    plant.hitShakeSec = nonnegative(shake);
  }
  return registry;
}
