import art from "@/data/forestSlategorgeHarlequin.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const pixels = compileIndexedPose(art.pose, art.palette, x - 7, y - 5);

export function drawSlategorgeHarlequin(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute ||
    distance(state.player, art.cell) <= 3
  )
    return;

  const phase = Math.floor(tick * 4) % 8;
  const paddle = phase < 4 ? phase : 7 - phase;
  for (const pixel of pixels) rect(pixel.color, pixel.x + paddle, pixel.y, 1);
  if (paddle > 0) {
    rect("#91a49a", x - 8 + paddle, y + 4, 3);
    rect("#6d8880", x - 7 - paddle, y + 2, 2);
  }
}
