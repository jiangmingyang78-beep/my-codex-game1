import {
  CURRENT_SURVIVAL_GENERATION,
  FIRST_FRONTIER_BIOME,
  CHUNK_SIZE as SIZE,
  SURVIVAL_BIOMES,
  SURVIVAL_CAMP as camp,
  climateBiome,
  insideStarterCamp,
} from "./survivalBiomes";
import { STARTER_CLIMATE, sampleClimate } from "./survivalNoise";

const AREA = SIZE * SIZE;
export const MICROCLIMATES = [
  "temperate",
  "frost",
  "wet",
  "exposed",
  "arid",
] as const;

export function classifySurvivalBiome(
  generation: number,
  elevation: number,
  temperature: number,
  moisture: number,
): number {
  if (generation < 5) return climateBiome(elevation, temperature, moisture);
  // Chunk climate is stored as Float32. Settlement and terrain must make the same cut.
  const height = Math.fround(elevation);
  const warmth = Math.fround(temperature);
  const wetness = Math.fround(moisture);
  if (height >= 0.67 && wetness < 0.51 && warmth >= 0.34)
    return FIRST_FRONTIER_BIOME + 2;
  if (height <= 0.49 && wetness > 0.65 && warmth >= 0.37 && warmth < 0.63)
    return FIRST_FRONTIER_BIOME;
  if (
    height > 0.45 &&
    height < 0.69 &&
    wetness > 0.625 &&
    warmth >= 0.42 &&
    warmth < 0.71
  )
    return FIRST_FRONTIER_BIOME + 1;
  return climateBiome(height, warmth, wetness);
}

export function terrainPass(
  seed: number,
  x: number,
  y: number,
  generation = CURRENT_SURVIVAL_GENERATION,
) {
  const terrain = new Uint8Array(AREA);
  const elevation = new Float32Array(AREA);
  const temperature = new Float32Array(AREA);
  const moisture = new Float32Array(AREA);
  const left = x * SIZE;
  const top = y * SIZE;
  const blendedStarter = generation >= 5;
  for (let row = 0, i = 0; row < SIZE; row++) {
    const wy = top + row;
    for (let col = 0; col < SIZE; col++, i++) {
      const wx = left + col;
      const climate =
        blendedStarter && insideStarterCamp(wx, wy)
          ? STARTER_CLIMATE
          : sampleClimate(seed, wx, wy, camp, blendedStarter ? 0.12 : 0);
      elevation[i] = climate.elevation;
      temperature[i] = climate.temperature;
      moisture[i] = climate.moisture;
      terrain[i] =
        elevation[i] < 0.25 + (moisture[i] - 0.5) * 0.14
          ? 5
          : elevation[i] > 0.84
            ? 9
            : 1;
    }
  }
  return { seed, x, y, terrain, elevation, temperature, moisture };
}

export function biomePass(
  c: ReturnType<typeof terrainPass>,
  generation = CURRENT_SURVIVAL_GENERATION,
) {
  const microclimate = new Uint8Array(AREA);
  const terrain = c.terrain.slice();
  const regions = new Uint8Array(AREA);
  const snow = new Uint8Array(AREA);
  for (let i = 0; i < AREA; i++) {
    const region = classifySurvivalBiome(
      generation,
      c.elevation[i],
      c.temperature[i],
      c.moisture[i],
    );
    regions[i] = region;
    snow[i] = Math.round(
      255 *
        Math.min(
          1,
          Math.max(0, (0.55 - c.temperature[i]) * 2.5) * (0.45 + c.moisture[i]),
        ),
    );
    microclimate[i] =
      c.temperature[i] < 0.36
        ? 1
        : c.moisture[i] > 0.68
          ? 2
          : c.elevation[i] > 0.74
            ? 3
            : c.moisture[i] < 0.32
              ? 4
              : 0;
    if (
      region === FIRST_FRONTIER_BIOME &&
      c.elevation[i] < 0.36 + (c.moisture[i] - 0.63) * 0.45
    )
      terrain[i] = 5;
    if (
      region === FIRST_FRONTIER_BIOME + 1 &&
      c.elevation[i] < 0.5 &&
      c.moisture[i] > 0.71
    )
      terrain[i] = 5;
    if (region === FIRST_FRONTIER_BIOME + 2 && c.elevation[i] > 0.8)
      terrain[i] = 9;
    if (terrain[i] === 1) terrain[i] = SURVIVAL_BIOMES[region].floor;
  }
  return { ...c, terrain, regions, snow, microclimate };
}
