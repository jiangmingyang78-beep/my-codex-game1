import type { LightGrid } from "../world/lightGrid";

type Point = { x: number; y: number };
export type Category = "hostile" | "elite" | "neutral";
export interface SpawnSettings {
  minSpawnRadius: number;
  maxSpawnRadius: number;
  despawnRadius: number;
  categoryCap: Record<Category, number>;
}
export type View = Point & { width: number; height: number };
export function spawnRadii(settings: SpawnSettings, tile: number, view?: View) {
  const min = Math.max(
    settings.minSpawnRadius * tile,
    view ? Math.hypot(view.width, view.height) / 2 + tile : 0,
  );
  const max = settings.maxSpawnRadius * tile;
  return {
    min,
    max,
    despawn: settings.despawnRadius * tile,
  };
}
export function inRing(
  p: Point,
  hero: Point,
  radii: ReturnType<typeof spawnRadii>,
  view?: View,
) {
  const margin = 12;
  if (
    view &&
    p.x >= view.x - margin &&
    p.x <= view.x + view.width + margin &&
    p.y >= view.y - margin &&
    p.y <= view.y + view.height + margin
  )
    return false;
  const dx = p.x - hero.x;
  const dy = p.y - hero.y;
  if (Math.abs(dx) > radii.max || Math.abs(dy) > radii.max) return false;
  const d = Math.hypot(dx, dy);
  return d >= radii.min && d <= radii.max;
}
const ordinary = { maxSky: 7, maxBlock: 2 };
const shadow = { maxSky: 7, maxBlock: 0 };
export function spawnLightAllowed(grid: LightGrid, p: Point, id: string) {
  return !grid.isSafeFromSpawn(
    p.x,
    p.y,
    id === "coal_shade" || id === "shadow_lynx" ? shadow : ordinary,
  );
}
export function categoryOf(id: string): Category {
  return id === "frozen_guard" || id === "ice_ram" || id === "shadow_lynx"
    ? "elite"
    : "hostile";
}
export interface Mob extends Point {
  enemyId: string;
  category?: Category;
  boss?: boolean;
  persistent?: boolean;
  playerInteracted?: boolean;
  taskLocked?: boolean;
  hp: number;
}
export function hasCapacity(
  mobs: Iterable<Mob>,
  category: Category,
  settings: SpawnSettings,
  amount = 1,
) {
  let count = 0;
  for (const mob of mobs)
    if (
      mob.hp > 0 &&
      !mob.boss &&
      (mob.category ?? categoryOf(mob.enemyId)) === category
    )
      count++;
  return count + amount <= settings.categoryCap[category];
}
export function protectedMob(mob: Mob) {
  return Boolean(
    mob.boss || mob.persistent || mob.taskLocked || mob.playerInteracted,
  );
}
export function shouldDespawn(mob: Mob, hero: Point, radius: number) {
  if (protectedMob(mob)) return false;
  const dx = mob.x - hero.x;
  const dy = mob.y - hero.y;
  // A NaN axis must still follow the original hypot comparison.
  if (
    (Math.abs(dx) > radius && !Number.isNaN(dy)) ||
    (Math.abs(dy) > radius && !Number.isNaN(dx))
  )
    return true;
  return Math.hypot(dx, dy) > radius;
}
export function despawnAlpha(
  mob: Mob,
  hero: Point,
  radius: number,
  tile: number,
) {
  if (protectedMob(mob)) return 1;
  return Math.max(
    0,
    Math.min(
      1,
      (radius - Math.hypot(mob.x - hero.x, mob.y - hero.y)) / (2 * tile),
    ),
  );
}
// Clear all AI, hit and optional flags before a recycled instance is published again.
export class MobPool<T extends object> {
  private free: T[] = [];
  constructor(prewarm = 0, create?: () => T) {
    if (create)
      for (let i = 0; i < Math.min(128, prewarm); i++) this.free.push(create());
  }
  release(mob: T) {
    if (this.free.length < 128) this.free.push(mob);
  }
  take(): T | undefined {
    const mob = this.free.pop();
    if (mob) this.reset(mob);
    return mob;
  }
  private reset(mob: T) {
    for (const key in mob)
      if (Object.hasOwn(mob, key)) Reflect.deleteProperty(mob, key);
  }
  acquire(initial: T): T {
    const mob = this.take();
    if (!mob) return initial;
    return Object.assign(mob, initial);
  }
}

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
