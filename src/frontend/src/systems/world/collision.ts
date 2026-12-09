import type { ObjectChange } from "@/core/types";
import { TILE, type World } from "./worldTypes";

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
  return tile === TILE.tree || tile === TILE.wall || tile === TILE.fireBase;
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
  if (x0 === x1 && y0 === y1) return solidAt(world, changes, x0, y0);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++)
      if (solidAt(world, changes, tx, ty)) return true;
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
    if (stepX !== 0 && !blockedAt(world, changes, nx + stepX, ny, radius))
      nx += stepX;
    if (stepY !== 0 && !blockedAt(world, changes, nx, ny + stepY, radius))
      ny += stepY;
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
