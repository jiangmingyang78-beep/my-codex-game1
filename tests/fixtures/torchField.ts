import assert from "node:assert/strict";
import type { GameEvent } from "@/core/types";
import { TILE } from "@/systems/world/worldTypes";
import { createTestRun, getTestSystems } from "./testFactories";

export function field() {
  const base = getTestSystems();
  const world = {
    ...base.world,
    getTileMeta: undefined,
    campfire: { x: 0, y: 0 },
    tiles: new Uint8Array(base.world.tiles.length).fill(TILE.path),
  };
  const sys = { ...base, world };
  const tx = 50;
  const ty = 25;
  const size = world.tileSize;
  const state = createTestRun({
    systems: sys,
    enemiesById: {},
    hero: {
      x: (tx + 0.5) * size,
      y: (ty + 0.5) * size,
      facingX: 1,
      facingY: 0,
      light: 40,
    },
  });
  const setTile = (x: number, y: number, tile: number) => {
    world.tiles[y * world.widthTiles + x] = tile;
  };
  const events: GameEvent[] = [];
  return { state, sys, tx, ty, size, setTile, events };
}

export function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
}
