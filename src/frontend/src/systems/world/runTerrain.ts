import {
  adventureTileAttributes,
  objectAttributes,
  snowAttributes,
  surfaceWithObject,
} from "@/core/elementAttributes";
import type { RunState, Systems } from "@/core/types";
import { type ElementTerrain, elementalRules } from "./elementGrid";
import { TILE, type WorldObject } from "./worldTypes";

const terrains = new WeakMap<RunState, ElementTerrain>();
const tileIds = new Map(Object.entries(TILE).map(([id, code]) => [code, id]));
export function baseIceAt(sys: Systems, x: number, y: number): boolean {
  const { widthTiles, heightTiles, tiles } = sys.world;
  return (
    x >= 0 &&
    x < widthTiles &&
    y >= 0 &&
    y < heightTiles &&
    tiles[y * widthTiles + x] === TILE.ice
  );
}

export function runTerrain(state: RunState, sys: Systems): ElementTerrain {
  const cached = terrains.get(state);
  if (cached) return cached;
  const { world } = sys;
  const size = world.tileSize;
  const objects = new Map<number, WorldObject>();
  const protectedTiles = new Set<number>();
  for (const o of world.objectList) {
    const index =
      Math.floor(o.y / size) * world.widthTiles + Math.floor(o.x / size);
    objects.set(index, o);
    if (
      o.fireproof ||
      [
        "campfire",
        "relay_socket",
        "beacon",
        "gate",
        "mirror_lamp",
        "story_prop",
      ].includes(o.kind)
    )
      protectedTiles.add(index);
  }
  const inside = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < world.widthTiles && y < world.heightTiles;
  const attributes = (x: number, y: number) => {
    if (!inside(x, y)) return adventureTileAttributes("wall");
    const index = y * world.widthTiles + x;
    const tile = adventureTileAttributes(tileIds.get(world.tiles[index]) ?? "");
    const base =
      tile.meltAt === undefined &&
      (world.getTileMeta?.(x, y).snowDepth ?? 0) > 0
        ? { ...snowAttributes, flammability: tile.flammability }
        : tile;
    const object = objects.get(index);
    if (!object) return base;
    const change = state.changesByObjectId[object.id];
    if (change?.gathered || change?.opened) return base;
    return surfaceWithObject(
      base,
      objectAttributes(object.kind, object.itemId),
    );
  };
  const terrain: ElementTerrain = {
    attributes,
    flowHeight(x, y) {
      if (!inside(x, y)) return -1;
      const code = world.tiles[y * world.widthTiles + x];
      if (code === TILE.wall || code === TILE.tree || code === TILE.fireBase)
        return -1;
      if (code === TILE.door) {
        const door = objects.get(y * world.widthTiles + x);
        if (!door || !state.changesByObjectId[door.id]?.opened) return -1;
      }
      return code === TILE.bog || code === TILE.ice
        ? 0
        : code === TILE.snow
          ? 2
          : 1;
    },
    waterSource(x, y) {
      return (
        inside(x, y) &&
        world.getTileMeta?.(x, y).material === "water" &&
        !baseIceAt(sys, x, y)
      );
    },
    fireproof(x, y) {
      if (!inside(x, y)) return true;
      const index = y * world.widthTiles + x;
      if (protectedTiles.has(index) || world.tiles[index] === TILE.wall)
        return true;
      const dx = (x + 0.5) * size - world.campfire.x;
      const dy = (y + 0.5) * size - world.campfire.y;
      const radius = elementalRules.campCoreTiles * size;
      if (Math.abs(dx) > radius || Math.abs(dy) > radius) return false;
      return Math.hypot(dx, dy) <= radius;
    },
    snowy(x, y) {
      if (!inside(x, y)) return false;
      return world.getTileMeta
        ? world.getTileMeta(x, y).snowDepth > 0
        : world.tiles[y * world.widthTiles + x] === TILE.snow;
    },
    flammable(x, y) {
      return attributes(x, y).flammability > 0;
    },
  };
  terrains.set(state, terrain);
  return terrain;
}
