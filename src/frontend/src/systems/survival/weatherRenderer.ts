import { terrainNoise } from "./survivalNoise";

export function snowGust(seed: number, ageSec: number, windX: number): number {
  const low = terrainNoise(seed, ageSec / 3.4, 0, 801);
  const high = terrainNoise(seed, ageSec / 1.7, 0, 802);
  const bias = (low * 0.78 + high * 0.22) * 2 - 1;
  return windX + bias * (12 + Math.abs(windX) * 0.6);
}
