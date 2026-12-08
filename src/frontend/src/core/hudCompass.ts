import spatialConfig from "@/data/spatialGradient.json";
import type { RunState, Systems } from "./types";

export interface AnchorCompassReading {
  readonly title: string;
  readonly bearingDeg: number;
  readonly distanceTiles: number;
  readonly signal: number;
}

export function readAnchorCompass(
  state: RunState,
  sys: Systems,
): AnchorCompassReading | undefined {
  const { compass } = spatialConfig;
  if (!state.inventory[compass.itemId]) return;
  const { world } = sys;
  const beacon = world.objects.get(sys.data.worldObjects.finalBeaconId);
  let target = beacon && { x: beacon.x, y: beacon.y, title: compass.title };
  if (!target) {
    let farthest = -1;
    for (const region of world.regions) {
      const x = ((region.x0 + region.x1 + 1) * world.tileSize) / 2;
      const y = ((region.y0 + region.y1 + 1) * world.tileSize) / 2;
      const distance = Math.hypot(x - world.campfire.x, y - world.campfire.y);
      if (distance <= farthest) continue;
      farthest = distance;
      target = {
        x,
        y,
        title: sys.data.regions.get(region.id)?.name ?? region.id,
      };
    }
  }
  if (!target) return;
  const dx = target.x - state.hero.x;
  const dy = target.y - state.hero.y;
  const distanceTiles = Math.hypot(dx, dy) / world.tileSize;
  return {
    title: target.title,
    bearingDeg: distanceTiles ? (Math.atan2(dx, -dy) * 180) / Math.PI : 0,
    distanceTiles,
    signal:
      1 / (1 + (distanceTiles / compass.feedbackRange) ** compass.falloff),
  };
}
