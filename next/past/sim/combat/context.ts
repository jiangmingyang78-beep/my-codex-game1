import { nextRandom } from "../../../shared/rng";
import type { Grid } from "./grid";
import type { PastContent, PastState, World } from "./types";

export interface Ctx {
  readonly content: PastContent;
  readonly world: World;
  /** Rebuilt every step, so it is not part of the state. */
  readonly grid: Grid;
  state: PastState;
}

export function random(state: PastState): number {
  const next = nextRandom(state.random);
  state.random = next.state;
  return next.value;
}

export function distanceSq(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
}

const MAX_SUBSTEP = 4;

/** Moves a point, sliding along obstacles. Short substeps stop fast bodies passing through walls. */
export function moveBody(world: World, body: { x: number; y: number }, dx: number, dy: number): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_SUBSTEP));
  const sx = dx / steps;
  const sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0 && !world.blocked(body.x + sx, body.y)) body.x += sx;
    if (sy !== 0 && !world.blocked(body.x, body.y + sy)) body.y += sy;
  }
}
