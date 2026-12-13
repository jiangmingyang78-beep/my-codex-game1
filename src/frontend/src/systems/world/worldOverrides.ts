import type { GameData } from "@/core/dataTypes";
import type { WorldLayout } from "./worldLayout";
import {
  TILE,
  type World,
  type WorldObject,
  sortedWorldObjects,
} from "./worldTypes";

export interface Grid {
  w: number;
  h: number;
  tiles: Uint8Array;
}

export const at = (g: Grid, x: number, y: number) => y * g.w + x;

export function tileIndex(g: Grid, x: number, y: number): number {
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    y < 0 ||
    x >= g.w ||
    y >= g.h
  )
    throw new Error(`Map tile (${x}, ${y}) is outside ${g.w}×${g.h}`);
  return at(g, x, y);
}

function fillRect(
  g: Grid,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tile: number,
): void {
  tileIndex(g, x0, y0);
  tileIndex(g, x1, y1);
  if (x0 > x1 || y0 > y1) throw new Error("Invalid map rectangle");
  for (let y = y0; y <= y1; y++) {
    g.tiles.fill(tile, at(g, x0, y), at(g, x1, y) + 1);
  }
}

export function carveTerrain(g: Grid, layout: WorldLayout): void {
  g.tiles.fill(TILE.wall);
  for (const { bounds, terrain } of layout.regions) {
    tileIndex(g, bounds.x0, bounds.y0);
    tileIndex(g, bounds.x1, bounds.y1);
    if (bounds.x0 > bounds.x1 || bounds.y0 > bounds.y1)
      throw new Error(`Invalid bounds for ${bounds.id}`);
    for (const { x0, y0, x1, y1, tile } of terrain)
      fillRect(g, x0, y0, x1, y1, TILE[tile]);
  }
  for (const { gate, relay, beacon } of layout.regions) {
    for (const t of gate?.tiles ?? [])
      g.tiles[tileIndex(g, t.x, t.y)] = TILE.door;
    if (relay) g.tiles[tileIndex(g, relay.x, relay.y)] = TILE.fireBase;
    if (beacon) g.tiles[tileIndex(g, beacon.x, beacon.y)] = TILE.fireBase;
  }
  g.tiles[tileIndex(g, layout.campfire.x, layout.campfire.y)] = TILE.fireBase;
}

type Tile = { tx: number; ty: number };
type Renewal = { renewalLimit?: number; respawnCooldownSec?: number };
type Resource = Pick<WorldObject, "itemId" | "yield" | "renewable"> & Renewal;
type Spawn = { enemyId?: string; regionId?: string };
export interface WorldOverrides {
  version: number;
  addedObjects: (Tile & Resource & { id: string; itemId: string })[];
  removedObjectIds: string[];
  movedObjects: Record<string, Tile>;
  editedObjects: Record<string, Resource>;
  addedSpawns: (Tile & Spawn & { id: string; enemyId: string })[];
  removedSpawnIds: string[];
  movedSpawns: Record<string, Tile>;
  editedSpawns: Record<string, Spawn>;
}

export const emptyOverrides: WorldOverrides = {
  version: 1,
  addedObjects: [],
  removedObjectIds: [],
  movedObjects: {},
  editedObjects: {},
  addedSpawns: [],
  removedSpawnIds: [],
  movedSpawns: {},
  editedSpawns: {},
};

const populated = (v: object) => Object.keys(v).length > 0;
const clip = (n: number, size: number) =>
  Math.max(0, Math.min(size - 1, Math.round(Number.isFinite(n) ? n : 0)));

export function applyWorldOverrides(world: World, o?: WorldOverrides): World {
  if (!o || !Object.values(o).some(populated)) return world;
  const position = ({ tx, ty }: Tile, fallback: string) => {
    const x = clip(tx, world.widthTiles);
    const y = clip(ty, world.heightTiles);
    const region = world.regions.find(
      (r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1,
    );
    return {
      x: (x + 0.5) * world.tileSize,
      y: (y + 0.5) * world.tileSize,
      regionId: region?.id ?? fallback,
    };
  };
  function update<T extends { regionId: string }>(
    source: ReadonlyMap<string, T>,
    removed: string[],
    moved: Record<string, Tile>,
    edits: Record<string, object>,
  ) {
    const result = new Map(source);
    for (const id of removed) result.delete(id);
    for (const [id, entry] of result) {
      if (!moved[id] && !edits[id]) continue;
      const pos = moved[id] && position(moved[id], entry.regionId);
      result.set(id, { ...entry, ...pos, ...edits[id] });
    }
    return result;
  }
  const objects = update(
    world.objects,
    o.removedObjectIds,
    o.movedObjects,
    o.editedObjects,
  );
  const spawns = update(
    world.spawns,
    o.removedSpawnIds,
    o.movedSpawns,
    o.editedSpawns,
  );
  const fallback = world.regions[0]?.id ?? "";
  for (const node of o.addedObjects) {
    const { tx, ty, ...resource } = node;
    const obj = {
      ...resource,
      kind: "node" as const,
      yield: node.yield ?? 1,
      renewable: node.renewable ?? false,
      ...position({ tx, ty }, fallback),
    };
    objects.set(node.id, obj);
  }
  for (const s of o.addedSpawns) {
    const pos = position(s, fallback);
    const point = {
      ...pos,
      spawnId: s.id,
      enemyId: s.enemyId,
      regionId: s.regionId ?? pos.regionId,
    };
    spawns.set(s.id, point);
  }
  const objectList = sortedWorldObjects(objects);
  return { ...world, objects, objectList, spawns };
}

type Region = GameData["regionList"][number];
const originals = new WeakMap<Region, Region["residentSpawns"]>();
export const residents = (r: Region) => originals.get(r) ?? r.residentSpawns;

// Activation reads region rosters, while positioning reads World.spawns.
export function syncResidentSpawns(
  data: GameData,
  world: World,
  o: WorldOverrides,
) {
  if (!Object.entries(o).some(([k, v]) => k.includes("Spawn") && populated(v)))
    return;
  const defs = data.regionList.flatMap(residents);
  for (const s of o.addedSpawns)
    defs.push({ spawnId: s.id, enemyId: s.enemyId });
  for (const r of data.regionList) {
    if (!originals.has(r)) originals.set(r, r.residentSpawns);
    const roster = defs.filter(
      (spawn) => world.spawns.get(spawn.spawnId)?.regionId === r.id,
    );
    for (let i = 0; i < roster.length; i++) {
      const spawn = roster[i];
      roster[i] = {
        ...spawn,
        enemyId: o.editedSpawns[spawn.spawnId]?.enemyId ?? spawn.enemyId,
      };
    }
    r.residentSpawns = roster;
  }
}
