import { loadDataFiles } from "@/core/gameData";
const plantData = loadDataFiles().plants;

export type PlantDef = (typeof plantData.plants)[number];
export interface Plant {
  key: string;
  plantId: string;
  tx: number;
  ty: number;
  stage: number;
  wild: boolean;
  growthSec: number;
  hp: number;
  stump: boolean;
  wateredSec: number;
  fertilizedSec: number;
  fertilizeMult: number;
  frostProofSec: number;
  hitShakeSec: number;
}
export type PlantRegistry = Map<string, Plant>;
const ALL_PLANT_DEFS = plantData.plants;
const byId = new Map(ALL_PLANT_DEFS.map((def) => [def.id, def]));
const bySeed = new Map(
  ALL_PLANT_DEFS.filter((def) => def.id !== "shinboku_cedar").map((def) => [
    def.seedItemId,
    def,
  ]),
);
const fertilizers = new Map(Object.entries(plantData.fertilizers));

export const tileKey = (tx: number, ty: number) => `${tx},${ty}`;
export const getPlantDef = (id: string) => byId.get(id);
export const getPlantBySeed = (id: string) => bySeed.get(id);
export const getFertilizerDef = (id: string) => fertilizers.get(id);
export const createPlantRegistry = (): PlantRegistry => new Map();

export function canPlantAt(
  registry: PlantRegistry,
  tx: number,
  ty: number,
  plantId: string,
  terrain: string,
  nearWater = false,
) {
  const def = getPlantDef(plantId);
  return Boolean(
    Number.isInteger(tx) &&
      Number.isInteger(ty) &&
      def &&
      def.allowedTerrain.includes(terrain) &&
      (!def.requiresNearWater || nearWater) &&
      !registry.has(tileKey(tx, ty)),
  );
}

export function spawnPlant(
  registry: PlantRegistry,
  plantId: string,
  tx: number,
  ty: number,
  { stage = 0, wild = false } = {},
) {
  const def = getPlantDef(plantId);
  if (
    !def ||
    !Number.isInteger(tx) ||
    !Number.isInteger(ty) ||
    (stage !== 0 && stage !== 1 && stage !== 2)
  )
    return null;
  const key = tileKey(tx, ty);
  if (registry.has(key)) return null;
  const plant = {
    key,
    plantId,
    tx,
    ty,
    stage,
    wild,
    growthSec: 0,
    hp: def.chopHp,
    stump: false,
    wateredSec: 0,
    fertilizedSec: 0,
    fertilizeMult: 1,
    frostProofSec: 0,
    hitShakeSec: 0,
  };
  registry.set(key, plant);
  return plant;
}

export function plantFromSeed(
  registry: PlantRegistry,
  tx: number,
  ty: number,
  itemId: string,
  terrain: string,
  nearWater = false,
) {
  const def = getPlantBySeed(itemId);
  if (!def || !canPlantAt(registry, tx, ty, def.id, terrain, nearWater))
    return null;
  return spawnPlant(registry, def.id, tx, ty);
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
