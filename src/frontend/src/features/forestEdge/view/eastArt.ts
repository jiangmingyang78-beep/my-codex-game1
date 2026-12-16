import type { Point } from "../sim/state";
import { center, type makeRect } from "./pixelArt";

type Rect = ReturnType<typeof makeRect>;

export function drawEast(rect: Rect, flowing: boolean, tick: number) {
  // The sluice terminates at the existing eastern waterline. It has no
  // collision layer; the herd only sees real changes to shelterbelt cells.
  const x = 26 * 16;
  const y = 10 * 16;
  rect("#423b32", x, y, 112, 13);
  rect("#9f8865", x, y + 1, 112, 10);
  rect(flowing ? "#337885" : "#71583d", x, y + 3, 112, 7);
  for (let i = 0; i < 8; i++) {
    const left = x + i * 14;
    rect("#54493a", left, y + 1, 1, 2);
    rect("#54493a", left + 6, y + 10, 1, 2);
    if (!flowing) {
      rect("#ae8557", left + 2, y + 6, 5, 2);
      rect("#614735", left + 5, y + 4, 2, 2);
      continue;
    }
    const surface = x + ((i * 14 + Math.floor(tick * 16)) % 106);
    rect("#a3f4e1", surface, y + 4 + (i % 3), 6);
    rect("#67bcc1", surface - 1, y + 8, 4);
    rect("#467146", left + 3, y - 4, 2, 6);
    rect("#adc759", left + 1, y - 3, 1, 4);
    rect("#779742", left + 5, y - 2, 2, 4);
  }
  for (const post of [x, x + 6]) rect("#513f31", post, y - 2, 4, 17);
  rect("#cfad75", x - 1, y - 1, 12, 2);
}

// Observation marks must remain visible on top of the stumps in the gap.
export function drawHerdTrail(rect: Rect, tick: number, trail: Point[]) {
  for (const [index, point] of trail.entries()) {
    const [px, py] = center(point);
    const lit = Math.floor(tick * 6) % trail.length === index;
    rect(lit ? "#fff6cd" : "#edb35d", px - 2, py, lit ? 5 : 3, 2);
  }
}
