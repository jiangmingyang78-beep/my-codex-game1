import { cellIndex } from "../../shared/atlas";
import { type Atlas, type Cell, REGION, SCALE, Surface } from "../../shared/contracts";
import { cellToPresentBlock } from "../../shared/coords";

/** 2 atlas cells per second, at 2 blocks per cell. */
export const PRESENT_SPEED_BLOCKS_PER_SECOND = 4;
export const PRESENT_SIZE_BLOCKS = REGION.size * SCALE.presentBlocks;

/** Continuous position in Present blocks from the north-west corner of REGION. */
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
  const block = cellToPresentBlock(start);
  return { x: block.x + 0.5, y: block.y + 0.5 };
}

function walkable(atlas: Atlas, blockX: number, blockY: number): boolean {
  const cellX = REGION.x + Math.floor(blockX / SCALE.presentBlocks);
  const cellY = REGION.y + Math.floor(blockY / SCALE.presentBlocks);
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
  const step = (PRESENT_SPEED_BLOCKS_PER_SECOND * dt) / length;
  const max = PRESENT_SIZE_BLOCKS - 0.001;

  let { x, y } = state;
  const nextX = Math.min(max, Math.max(0, x + direction.x * step));
  if (walkable(atlas, nextX, y)) x = nextX;
  const nextY = Math.min(max, Math.max(0, y + direction.y * step));
  if (walkable(atlas, x, nextY)) y = nextY;
  return { x, y };
}

/** Camera heading in quarter turns, 0 = looking north (toward -y). */
export type Heading = 0 | 1 | 2 | 3;

export function turnHeading(heading: Heading, turns: number): Heading {
  return (((heading + turns) % 4) + 4) % 4 as Heading;
}

/**
 * Convert a screen direction (x right, y down) into a world direction for
 * the given camera heading, so W always moves away from the camera.
 */
export function screenToWorld(direction: Direction, heading: Heading): Direction {
  const clean = (value: number) => (value === 0 ? 0 : value);
  switch (heading) {
    case 0:
      return { x: clean(direction.x), y: clean(direction.y) };
    case 1:
      return { x: clean(-direction.y), y: clean(direction.x) };
    case 2:
      return { x: clean(-direction.x), y: clean(-direction.y) };
    case 3:
      return { x: clean(direction.y), y: clean(-direction.x) };
  }
}
