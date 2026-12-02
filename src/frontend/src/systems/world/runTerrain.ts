import type { RunState, Systems } from "@/core/types";
import { getPlantDef } from "../survival/plantRegistry";
import { type ElementTerrain, elementalRules } from "./elementGrid";
import { TILE, type WorldObject } from "./worldTypes";

const terrains = new WeakMap<RunState, ElementTerrain>();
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
  const plants = new Map<number, WorldObject>();
  const protectedTiles = new Set<number>();
  for (const o of world.objectList) {
    const index =
      Math.floor(o.y / size) * world.widthTiles + Math.floor(o.x / size);
    if (o.kind === "node") plants.set(index, o);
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
  const terrain: ElementTerrain = {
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
      if (!inside(x, y)) return false;
      const i = y * world.widthTiles + x;
      const node = plants.get(i);
      if (node && state.changesByObjectId[node.id]?.gathered) return false;
      const plant =
        world.tiles[i] === TILE.tree || node?.itemId === "wood"
          ? "frost_pine"
          : node?.itemId === "berry"
            ? "snow_berry_bush"
            : node?.itemId === "fiber"
              ? "tundra_grass"
              : "";
      return getPlantDef(plant)?.flammable === true;
    },
  };
  terrains.set(state, terrain);
  return terrain;
}
