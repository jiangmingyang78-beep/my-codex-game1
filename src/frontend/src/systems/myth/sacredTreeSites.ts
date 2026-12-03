import definitions from "@/data/mythTrees.json";
import {
  SURVIVAL_CAMP,
  solidSurvivalTerrain,
} from "../survival/survivalBiomes";
import { seededValue } from "../survival/survivalNoise";

const banyan = definitions.find((tree) => tree.id === "ashvattha_banyan")!;
const native = definitions.filter((tree) => tree.biomes && tree !== banyan);

type TreeTerrain = { tile: number; reservation: number };
export function sacredBanyanSite(
  seed: number,
  generation: number,
  tileAt: (x: number, y: number) => TreeTerrain,
) {
  if (generation < (banyan.introducedIn ?? Number.POSITIVE_INFINITY))
    return null;
  const { minDistance = 18, maxDistance = 36 } = banyan.effect;
  let best = 1;
  let chosen = null;
  for (let dy = -maxDistance; dy <= maxDistance; dy++) {
    for (let dx = -maxDistance; dx <= maxDistance; dx++) {
      const radius = Math.hypot(dx, dy);
      if (radius < minDistance || radius > maxDistance) continue;
      const x = SURVIVAL_CAMP.x + dx;
      const y = SURVIVAL_CAMP.y + dy;
      const rank = seededValue(seed, x, y, 1709);
      if (rank >= best) continue;
      const { tile, reservation } = tileAt(x, y);
      if (tile !== 1 || reservation) continue;
      best = rank;
      chosen = { x, y };
    }
  }
  return chosen;
}

export function sacredTreeAt(
  seed: number,
  generation: number,
  x: number,
  y: number,
  biome: number,
  tile: number,
  landmark: { x: number; y: number } | null,
) {
  if (solidSurvivalTerrain(tile) || tile === 2) return;
  if (landmark?.x === x && landmark.y === y) return banyan.id;
  const roll = seededValue(seed, x, y, 1708);
  return native.find(
    (tree) =>
      generation >= (tree.introducedIn ?? Number.POSITIVE_INFINITY) &&
      roll < (tree.spawnChance ?? 0) &&
      tree.biomes?.includes(biome),
  )?.id;
}
