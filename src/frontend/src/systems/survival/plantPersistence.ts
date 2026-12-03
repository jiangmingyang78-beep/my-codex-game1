import {
  type PlantRegistry,
  createPlantRegistry,
  getPlantDef,
  spawnPlant,
} from "./plantRegistry";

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
