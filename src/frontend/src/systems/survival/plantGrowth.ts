import {
  type Plant,
  type PlantDef,
  type PlantRegistry,
  getPlantDef,
} from "./plantRegistry";
import type { getWeatherModifiers } from "./weatherSystem";

type Climate = Partial<ReturnType<typeof getWeatherModifiers>>;
type HeatSource = { x: number; y: number; radius: number };

export function plantWarmth(
  plant: Plant,
  heat: readonly HeatSource[],
  tile: number,
): boolean {
  const x = (plant.tx + 0.5) * tile;
  const y = (plant.ty + 0.5) * tile;
  return heat.some(
    (source) => (source.x - x) ** 2 + (source.y - y) ** 2 <= source.radius ** 2,
  );
}

export function plantGrowthFactors(
  plant: Plant,
  def: PlantDef,
  weather: Climate,
  warm: boolean,
  habitat = 1,
) {
  const protectedFromFrost = warm || plant.frostProofSec > 0;
  const blizzard = weather.blizzard || weather.weatherId === "blizzard";
  const base = weather.plantGrowthMult ?? 1;
  const climate = blizzard && protectedFromFrost ? Math.max(1, base) : base;
  const warmth = protectedFromFrost ? (def.heatGrowthBonus ?? 1) : 1;
  const favorite = def.preferredWeather === weather.weatherId ? 1.25 : 1;
  const moisture = weather.autoWater || plant.wateredSec > 0 ? 1.35 : 1;
  const fertilizer = plant.fertilizeMult;
  return {
    protectedFromFrost,
    climate,
    warmth,
    favorite,
    moisture,
    fertilizer,
    habitat,
  };
}

export function advanceStages(
  plant: Plant,
  def: PlantDef,
  canMature?: (plant: Plant) => boolean,
) {
  while (plant.stage < 2 && plant.growthSec >= def.stageSec[plant.stage]) {
    const duration = def.stageSec[plant.stage];
    if (plant.stage === 1 && def.solid && canMature?.(plant) === false) {
      plant.growthSec = duration;
      return;
    }
    plant.growthSec -= duration;
    plant.stage++;
    if (plant.stage === 2) {
      plant.growthSec = 0;
      plant.hp = def.chopHp;
    }
  }
}

function elapseBuffs(plant: Plant, dt: number) {
  plant.wateredSec = Math.max(0, plant.wateredSec - dt);
  plant.fertilizedSec = Math.max(0, plant.fertilizedSec - dt);
  plant.frostProofSec = Math.max(0, plant.frostProofSec - dt);
  if (!plant.fertilizedSec) plant.fertilizeMult = 1;
}

export function tickPlants(
  registry: PlantRegistry,
  dt: number,
  weatherMods: Partial<ReturnType<typeof getWeatherModifiers>>,
  heatSources: readonly { x: number; y: number; radius: number }[],
  tileSize: number,
  canMature?: (plant: Plant) => boolean,
  localGrowth?: (plant: Plant) => number,
) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  for (const plant of registry.values()) {
    plant.hitShakeSec = Math.max(0, plant.hitShakeSec - dt);
    let remaining = dt;
    if (!plant.stump && plant.stage < 2) {
      const def = getPlantDef(plant.plantId)!;
      const habitat = localGrowth?.(plant) ?? 1;
      const warm = plantWarmth(plant, heatSources, tileSize);
      if (weatherMods.autoWater)
        plant.wateredSec = Math.max(plant.wateredSec, 60);
      while (remaining > 0 && plant.stage < 2) {
        const step = Math.min(
          remaining,
          (!weatherMods.autoWater && plant.wateredSec) ||
            Number.POSITIVE_INFINITY,
          plant.fertilizedSec || Number.POSITIVE_INFINITY,
          plant.frostProofSec || Number.POSITIVE_INFINITY,
        );
        const { climate, warmth, favorite, moisture, fertilizer } =
          plantGrowthFactors(plant, def, weatherMods, warm);
        plant.growthSec +=
          step * climate * warmth * favorite * moisture * fertilizer * habitat;
        elapseBuffs(plant, step);
        remaining -= step;
        advanceStages(plant, def, canMature);
      }
      if (weatherMods.autoWater && plant.stage < 2)
        plant.wateredSec = Math.max(plant.wateredSec, 60);
    }
    if (remaining > 0) elapseBuffs(plant, remaining);
  }
}
