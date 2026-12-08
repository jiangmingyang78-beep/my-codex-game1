import type { LookupDrop } from "@/core/lookupIndex";
import survivalConfig from "@/data/survivalConfig.json";
import biomes from "@/data/survivalFrontier.json";
import { FIRST_FRONTIER_BIOME } from "./survivalBiomes";

type Habitat = (typeof biomes)[number];
type Point = { x: number; y: number };
type Weather = { weatherId: string; autoWater: boolean };

export function frontierHabitat(biomeId: number): Habitat | undefined {
  return biomes[biomeId - FIRST_FRONTIER_BIOME];
}

export function wildlifeForages(
  habitat: Habitat,
  weather: Weather,
  phase: string,
) {
  if (habitat.activity === "rain") return weather.autoWater;
  if (habitat.activity === "clearDay")
    return phase === "day" && weather.weatherId === "clear";
  return phase !== "day" && weather.weatherId !== "blizzard";
}

export function frontierGrowth(
  habitat: Habitat,
  plantId: string,
  weather: Weather,
  pos: Point,
  visits: readonly { animal: string; at: Point }[],
) {
  if (plantId !== habitat.forage) return 1;
  const nearby = visits.some(
    ({ animal, at }) =>
      animal === habitat.animal &&
      (pos.x - at.x) ** 2 + (pos.y - at.y) ** 2 <= 9,
  );
  const climate =
    habitat.activity === "rain"
      ? weather.autoWater
      : habitat.activity === "clearDay"
        ? weather.weatherId === "clear"
        : weather.weatherId === "freezing_fog";
  return (climate ? habitat.growth : 1) * (nearby ? 1.3 : 1);
}

const readLootTables = () =>
  survivalConfig.enemyLoot.map(({ item, count, healing, maxHp }) => ({
    maxHp: maxHp ?? Number.POSITIVE_INFINITY,
    stock: { [item]: count },
    healing: healing ?? 0,
    rows: [
      { id: item, count, chance: 1 },
      ...(healing ? [{ id: "healing_pickup", count: healing, chance: 1 }] : []),
    ] satisfies LookupDrop[],
  }));

let lootTables = readLootTables();
export const refreshSurvivalLoot = import.meta.env?.DEV
  ? () => {
      lootTables = readLootTables();
    }
  : undefined;

/** Survival's existing guaranteed drops are keyed by the unscaled enemy HP. */
export function survivalEnemyLoot(baseHp: number) {
  return (
    lootTables.find((row) => baseHp <= row.maxHp) ??
    lootTables[lootTables.length - 1]
  );
}

const AMBIENT_LEVELS = [1, 0.75, 0.5, 0.3] as const;
const SLOW_FRAME_MS = 22;
const FAST_FRAME_MS = 18.5;
const BUDGET_WINDOW_MS = 1000;

export function createAmbientBudget() {
  let level = 0;
  let elapsed = 0;
  let frames = 0;
  let slowWindows = 0;
  let fastWindows = 0;

  function resetSamples() {
    elapsed = frames = slowWindows = fastWindows = 0;
  }

  return {
    resetSamples,
    sample(frameMs: number) {
      if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 250) {
        resetSamples();
        return AMBIENT_LEVELS[level];
      }
      elapsed += frameMs;
      frames++;
      if (elapsed < BUDGET_WINDOW_MS) return AMBIENT_LEVELS[level];
      const average = elapsed / frames;
      slowWindows = average >= SLOW_FRAME_MS ? slowWindows + 1 : 0;
      fastWindows = average <= FAST_FRAME_MS ? fastWindows + 1 : 0;
      elapsed = frames = 0;
      if (slowWindows >= 2 || fastWindows >= 4) {
        const step = slowWindows >= 2 ? 1 : -1;
        level = Math.max(0, Math.min(AMBIENT_LEVELS.length - 1, level + step));
        resetSamples();
      }
      return AMBIENT_LEVELS[level];
    },
  };
}
