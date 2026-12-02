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
