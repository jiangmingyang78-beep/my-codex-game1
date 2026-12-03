import type { ElementResistance } from "../buffs";
import { type FireCircle, insideFireCircle } from "../campCircle";
import {
  type Mob,
  type SpawnSettings,
  type View,
  inRing,
} from "../combat/spawnRules";
import type { LightGrid } from "../world/lightGrid";
import { spawnDirector } from "../world/worldContext";
import { campApproaches } from "./campApproach";
import { beaconGuardsAngle } from "./campProjects";
import {
  RAID_DIRECTIONS,
  type RaidDirection,
  raidDirectionAt,
  raidPlan,
} from "./nightForecast";
import { raidRules } from "./rhythm";
import { seededValue } from "./survivalNoise";

interface SpawnContext {
  seed: number;
  day: number;
  age: number;
  remaining: number;
  peacefulNight?: boolean;
  center: { x: number; y: number };
  view: View;
  tile: number;
  guarded: boolean;
  warded?: (x: number, y: number) => boolean;
  routes: ReadonlyMap<string, unknown>;
  grid: LightGrid;
  tuning: SpawnSettings;
  enemies: readonly Mob[];
  pool: readonly { id: string; elementResistance?: ElementResistance }[];
}

type Cell = { x: number; y: number };
const key = (x: number, y: number) => `${x},${y}`;
type Lane = { marker: Cell; cells: Set<string> };

/** Pick the busiest entrance on this side and keep only spawn routes through it. */
export function raidApproach(
  camp: Cell,
  direction: RaidDirection,
  minRadius: number,
  maxRadius: number,
  walkable: (x: number, y: number) => boolean,
  inCamp: (x: number, y: number) => boolean,
  preferred?: Cell,
) {
  const side = RAID_DIRECTIONS[direction];
  const routes = campApproaches(
    camp,
    maxRadius + 1,
    (x, y) =>
      walkable(x, y) &&
      (inCamp(x, y) || raidDirectionAt(camp, { x, y }) === direction),
    (from, to) => {
      const fromInside = inCamp(from.x, from.y);
      if (fromInside === inCamp(to.x, to.y)) return true;
      const inside = fromInside ? from : to;
      const outside = fromInside ? to : from;
      return outside.x - inside.x === side.x && outside.y - inside.y === side.y;
    },
  );
  const entrances = new Map<string, Lane>();
  for (const id of routes.keys()) {
    const [x, y] = id.split(",").map(Number);
    const distance = Math.hypot(x - camp.x, y - camp.y);
    if (
      distance < minRadius ||
      distance > maxRadius ||
      raidDirectionAt(camp, { x, y }) !== direction
    )
      continue;
    let marker = { x, y };
    let parent = routes.get(id);
    while (parent && !inCamp(parent.x, parent.y)) {
      marker = parent;
      parent = routes.get(key(marker.x, marker.y));
    }
    if (!parent || inCamp(marker.x, marker.y)) continue;
    const entry = key(marker.x, marker.y);
    const lane = entrances.get(entry) ?? { marker, cells: new Set<string>() };
    lane.cells.add(id);
    entrances.set(entry, lane);
  }
  let best = preferred && entrances.get(key(preferred.x, preferred.y));
  if (!best)
    for (const lane of entrances.values()) {
      if (!best || lane.cells.size > best.cells.size) best = lane;
    }
  const spawnRoutes = new Map<string, Cell | null>();
  const defenseCells = new Set<string>();
  for (const id of best?.cells ?? []) {
    const parent = routes.get(id) ?? null;
    spawnRoutes.set(id, parent);
    let next = parent;
    let cell = id;
    while (!defenseCells.has(cell)) {
      defenseCells.add(cell);
      if (!next || inCamp(next.x, next.y)) break;
      cell = key(next.x, next.y);
      next = routes.get(cell) ?? null;
    }
  }
  return { routes, spawnRoutes, defenseCells, marker: best?.marker };
}

/** Sample only connected, unlit approaches outside the viewport. Unspent budget can be retried. */
export function raidSpawnPoints(ctx: SpawnContext) {
  if (ctx.peacefulNight) return [];
  const { direction, weakness } = raidPlan(ctx.seed, ctx.day);
  const resistance = weakness === "ice" ? "chill" : "burn";
  const pool = ctx.pool.filter(
    (def) => (def.elementResistance?.[resistance] ?? 0) < 1,
  );
  const occupied = ctx.enemies.slice();
  const director = spawnDirector(
    ctx.grid,
    ctx.center,
    ctx.tuning,
    ctx.view,
    occupied,
    () => true,
  );
  const candidates: Cell[] = [];
  for (const id of ctx.routes.keys()) {
    const [tx, ty] = id.split(",").map(Number);
    const at = { x: (tx + 0.5) * ctx.tile, y: (ty + 0.5) * ctx.tile };
    if (
      raidDirectionAt(ctx.center, at) !== direction ||
      !inRing(at, ctx.center, director.ring, ctx.view) ||
      ctx.warded?.(tx, ty)
    )
      continue;
    if (
      ctx.guarded &&
      beaconGuardsAngle(Math.atan2(at.y - ctx.center.y, at.x - ctx.center.x))
    )
      continue;
    candidates.push(at);
  }
  const points: { enemyId: string; x: number; y: number }[] = [];
  for (
    let i = 0;
    i < raidRules.spawnAttempts &&
    points.length < ctx.remaining &&
    pool.length &&
    candidates.length;
    i++
  ) {
    const salt = Math.floor(ctx.age) + i;
    const candidate = Math.floor(
      seededValue(ctx.seed, ctx.day, 0, salt) * candidates.length,
    );
    const at = candidates[candidate];
    candidates[candidate] = candidates[candidates.length - 1];
    candidates.pop();
    let crowded = false;
    for (const enemy of occupied) {
      if (!(enemy.hp > 0)) continue;
      const dx = enemy.x - at.x;
      const dy = enemy.y - at.y;
      if (
        Math.abs(dx) <= ctx.tile &&
        Math.abs(dy) <= ctx.tile &&
        Math.hypot(dx, dy) < ctx.tile
      ) {
        crowded = true;
        break;
      }
    }
    if (crowded) continue;
    const index = Math.floor(
      seededValue(ctx.seed, ctx.day, 1, salt) * pool.length,
    );
    const enemyId = pool[index].id;
    if (!director.hasRoom(enemyId)) {
      pool.splice(index, 1);
      candidates.push(at);
      continue;
    }
    if (!director.allowsLocation(at, enemyId)) continue;
    const p = { ...at, enemyId };
    occupied.push({ ...p, hp: 1 });
    points.push(p);
  }
  return points;
}

const VISITOR_KINDS = ["snow_guest", "night_owl"] as const;
export const NIGHT_VISITOR_NAMES = {
  snow_guest: "Lost Snow Creature",
  night_owl: "Curious Night Owl",
} as const;
const GIFTS = ["ember_dust", "frostOre", "quartz", "antler"] as const;

export interface NightVisitor extends Cell {
  id: number;
  kind: (typeof VISITOR_KINDS)[number];
}

export interface PeacefulVisit {
  day: number;
  visitors: NightVisitor[];
}

/** Place non-combat guests just beyond the lit hearth, on distinct passable tiles. */
export function peacefulVisitors(
  seed: number,
  day: number,
  circle: FireCircle,
  tile: number,
  canStand: (x: number, y: number) => boolean,
): NightVisitor[] {
  if (circle.radius <= 0) return [];
  const count = 1 + Math.floor(seededValue(seed, day, 9, 17) * 2);
  const heading = seededValue(seed, day, 9, 18) * Math.PI * 2;
  const firstKind = Math.floor(seededValue(seed, day, 9, 19) * 2);
  const visitors: NightVisitor[] = [];
  for (let i = 0; i < 16 && visitors.length < count; i++) {
    // Subdivide the ring while keeping successive candidates on different sides.
    const angle = heading + (i * Math.PI * 2 * 7) / 16;
    const radius = circle.radius + tile * 1.3;
    const x =
      (Math.floor((circle.x + Math.cos(angle) * radius) / tile) + 0.5) * tile;
    const y =
      (Math.floor((circle.y + Math.sin(angle) * radius) / tile) + 0.5) * tile;
    if (
      insideFireCircle({ x, y }, circle) ||
      !canStand(x, y) ||
      visitors.some((guest) => Math.hypot(guest.x - x, guest.y - y) < tile * 2)
    )
      continue;
    const id = visitors.length;
    visitors.push({ id, x, y, kind: VISITOR_KINDS[(firstKind + id) % 2] });
  }
  return visitors;
}

/** Pay and grant the gift together. A dismissed visitor cannot be fed twice. */
export function offerNightVisitor(
  visit: PeacefulVisit,
  id: number,
  seed: number,
  player: Cell,
  reach: number,
  stock: Record<string, number>,
  offering: "berry" | "wood",
): (typeof GIFTS)[number] | undefined {
  const index = visit.visitors.findIndex((guest) => guest.id === id);
  const guest = visit.visitors[index];
  if (
    !guest ||
    Math.hypot(guest.x - player.x, guest.y - player.y) > reach ||
    !(stock[offering] > 0)
  )
    return;
  const gift =
    GIFTS[Math.floor(seededValue(seed, visit.day, id, 24) * GIFTS.length)];
  stock[offering]--;
  stock[gift] = (stock[gift] ?? 0) + 1;
  visit.visitors.splice(index, 1);
  return gift;
}

export function readPeacefulVisit(saved?: PeacefulVisit): PeacefulVisit {
  if (!Number.isSafeInteger(saved?.day) || !Array.isArray(saved?.visitors))
    return { day: 0, visitors: [] };
  const visitors = new Map<number, NightVisitor>();
  for (const guest of saved.visitors) {
    if (
      (guest?.id === 0 || guest?.id === 1) &&
      VISITOR_KINDS.includes(guest.kind) &&
      Number.isFinite(guest.x) &&
      Number.isFinite(guest.y)
    )
      visitors.set(guest.id, {
        id: guest.id,
        kind: guest.kind,
        x: guest.x,
        y: guest.y,
      });
  }
  return { day: saved.day, visitors: [...visitors.values()] };
}
