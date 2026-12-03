import {
  type Mob,
  type SpawnSettings,
  type View,
  categoryOf,
  hasCapacity,
  inRing,
  spawnLightAllowed,
  spawnRadii,
} from "../combat/spawnRules";
import type { LightGrid } from "./lightGrid";

type Point = { x: number; y: number };

export interface ISpawnDirector {
  readonly ring: ReturnType<typeof spawnRadii>;
  hasRoom(id: string, boss?: boolean, amount?: number): boolean;
  allowsLocation(at: Point, id: string): boolean;
  accepts(at: Point, id: string, boss?: boolean): boolean;
}
/** Snapshot the shared ring and light rules once per spawn attempt batch. */
export function spawnDirector(
  grid: LightGrid,
  center: Point,
  settings: SpawnSettings,
  view: View | undefined,
  mobs: Iterable<Mob>,
  clear: (at: Point) => boolean,
): ISpawnDirector {
  const ring = spawnRadii(settings, grid.tileSize, view);
  const hasRoom = (id: string, boss = false, amount = 1) =>
    boss || hasCapacity(mobs, categoryOf(id), settings, amount);
  const allowsLocation = (at: Point, id: string) =>
    inRing(at, center, ring, view) &&
    clear(at) &&
    spawnLightAllowed(grid, at, id);
  return {
    ring,
    hasRoom,
    allowsLocation,
    accepts: (at, id, boss) => hasRoom(id, boss) && allowsLocation(at, id),
  };
}
