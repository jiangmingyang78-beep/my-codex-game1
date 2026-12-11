import type { ObjectChange } from "@/core/types";
import { TILE, type World } from "./worldTypes";

const staticSolid = new Uint8Array(256);
staticSolid[TILE.tree] =
  staticSolid[TILE.wall] =
  staticSolid[TILE.fireBase] =
    1;

function closedGateAt(
  world: World,
  changes: Record<string, ObjectChange>,
  index: number,
): boolean {
  return !changes[world.gateTiles.get(index) ?? ""]?.opened;
}

/** True when the tile blocks movement. Out-of-map tiles are solid; an opened gate is passable. */
export function solidAt(
  world: World,
  changes: Record<string, ObjectChange>,
  tx: number,
  ty: number,
): boolean {
  if (tx < 0 || ty < 0 || tx >= world.widthTiles || ty >= world.heightTiles)
    return true;
  const index = ty * world.widthTiles + tx;
  const tile = world.tiles[index];
  if (tile === TILE.door) return closedGateAt(world, changes, index);
  return staticSolid[tile] === 1;
}

/** True when a circle (approximated by its AABB) at (x, y) overlaps any solid tile. */
export function blockedAt(
  world: World,
  changes: Record<string, ObjectChange>,
  x: number,
  y: number,
  radius: number,
): boolean {
  const s = world.tileSize;
  const x0 = Math.floor((x - radius) / s);
  const x1 = Math.floor((x + radius - 1e-6) / s);
  const y0 = Math.floor((y - radius) / s);
  const y1 = Math.floor((y + radius - 1e-6) / s);
  return blockedTiles(world, changes, x0, y0, x1, y1);
}

function blockedTiles(
  world: World,
  changes: Record<string, ObjectChange>,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): boolean {
  if (x0 === x1 && y0 === y1) return solidAt(world, changes, x0, y0);
  if (!(x0 <= x1 && y0 <= y1)) return false;
  const { widthTiles: width, heightTiles: height, tiles } = world;
  if (x0 < 0 || x1 >= width || y0 < 0 || y1 >= height) return true;
  for (let ty = y0; ty <= y1; ty++) {
    const start = ty * width;
    for (let index = start + x0, end = start + x1; index <= end; index++) {
      const tile = tiles[index];
      if (
        staticSolid[tile] === 1 ||
        (tile === TILE.door && closedGateAt(world, changes, index))
      )
        return true;
    }
  }
  return false;
}

export interface MoveOut {
  x: number;
  y: number;
}

/** Axis-separated move so bodies slide along walls. Writes into `out` (no allocation). */
export function moveWithCollision(
  world: World,
  changes: Record<string, ObjectChange>,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius: number,
  out: MoveOut,
): MoveOut {
  const span = world.tileSize;
  const halfTile = span / 2;
  let steps = 1;
  let stepX = dx;
  let stepY = dy;
  if (!(Math.max(Math.abs(dx), Math.abs(dy)) <= halfTile)) {
    const boundedX =
      Math.sign(dx) * Math.min(Math.abs(dx), span * world.widthTiles);
    const boundedY =
      Math.sign(dy) * Math.min(Math.abs(dy), span * world.heightTiles);
    steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(boundedX), Math.abs(boundedY)) / halfTile),
    );
    stepX = boundedX / steps;
    stepY = boundedY / steps;
  }
  let nx = x;
  let ny = y;
  for (let i = 0; i < steps; i++) {
    const previousX = nx;
    const previousY = ny;
    let x0: number | undefined;
    let x1: number | undefined;
    let y0: number | undefined;
    let y1: number | undefined;
    if (stepX !== 0) {
      const nextX = nx + stepX;
      const left = Math.floor((nextX - radius) / span);
      const right = Math.floor((nextX + radius - 1e-6) / span);
      const top = Math.floor((ny - radius) / span);
      const bottom = Math.floor((ny + radius - 1e-6) / span);
      if (!blockedTiles(world, changes, left, top, right, bottom)) {
        nx = nextX;
        x0 = left;
        x1 = right;
        y0 = top;
        y1 = bottom;
      }
    }
    if (stepY !== 0) {
      const nextY = ny + stepY;
      const left = x0 ?? Math.floor((nx - radius) / span);
      const right = x1 ?? Math.floor((nx + radius - 1e-6) / span);
      const top = Math.floor((nextY - radius) / span);
      const bottom = Math.floor((nextY + radius - 1e-6) / span);
      if (
        (top === y0 && bottom === y1) ||
        !blockedTiles(world, changes, left, top, right, bottom)
      )
        ny = nextY;
    }
    if (nx === previousX && ny === previousY) break;
  }
  out.x = nx;
  out.y = ny;
  return out;
}

export function regionIdAt(world: World, x: number, y: number): string | null {
  const tx = Math.floor(x / world.tileSize);
  const ty = Math.floor(y / world.tileSize);
  for (const r of world.regions) {
    if (tx >= r.x0 && tx <= r.x1 && ty >= r.y0 && ty <= r.y1) return r.id;
  }
  return null;
}

export function opaqueAt(
  world: World,
  changes: Record<string, ObjectChange>,
  x: number,
  y: number,
) {
  if (x < 0 || y < 0 || x >= world.widthTiles || y >= world.heightTiles)
    return true;
  const i = y * world.widthTiles + x;
  const t = world.tiles[i];
  return (
    t === TILE.wall || (t === TILE.door && closedGateAt(world, changes, i))
  );
}
const revisions = new WeakMap<object, number>();
export const obstacleRevision = (state: object) => revisions.get(state) ?? 0;
export function obstaclesChanged(state: object) {
  revisions.set(state, obstacleRevision(state) + 1);
}
