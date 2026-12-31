import { cellIndex } from "../../shared/atlas";
import { type Atlas, type Cell, REGION, SCALE, Surface } from "../../shared/contracts";
import { cellToPastTile } from "../../shared/coords";

/** 2 atlas cells per second, at 3 tiles per cell. */
export const PAST_SPEED_TILES_PER_SECOND = 6;
export const PAST_SIZE_TILES = REGION.size * SCALE.pastTiles;

/** Continuous position in Past tiles from the north-west corner of REGION. */
export interface WalkState {
  x: number;
  y: number;
}

export interface Direction {
  x: number;
  y: number;
}

export function createWalk(atlas: Atlas, start: Cell): WalkState {
  if (atlas.surface[cellIndex(start)] !== Surface.Land) {
    throw new Error(`walk start (${start.x}, ${start.y}) is not on land`);
  }
  const tile = cellToPastTile(start);
  return { x: tile.x, y: tile.y };
}

function walkable(atlas: Atlas, tileX: number, tileY: number): boolean {
  const cellX = REGION.x + Math.floor(tileX / SCALE.pastTiles);
  const cellY = REGION.y + Math.floor(tileY / SCALE.pastTiles);
  return atlas.surface[cellIndex({ x: cellX, y: cellY })] === Surface.Land;
}

/**
 * One walking step. Fresh water and sea both block; movement is
 * axis-separated so the player slides along shorelines, and the position
 * is clamped inside REGION. Pure: returns a new state, input untouched.
 */
export function stepWalk(
  state: WalkState,
  atlas: Atlas,
  direction: Direction,
  dtSeconds: number,
): WalkState {
  const length = Math.hypot(direction.x, direction.y);
  if (length === 0 || !Number.isFinite(length)) return { x: state.x, y: state.y };
  const dt = Math.min(0.05, Math.max(0, dtSeconds));
  const step = (PAST_SPEED_TILES_PER_SECOND * dt) / length;
  const max = PAST_SIZE_TILES - 0.001;

  let { x, y } = state;
  const nextX = Math.min(max, Math.max(0, x + direction.x * step));
  if (walkable(atlas, nextX, y)) x = nextX;
  const nextY = Math.min(max, Math.max(0, y + direction.y * step));
  if (walkable(atlas, x, nextY)) y = nextY;
  return { x, y };
}
