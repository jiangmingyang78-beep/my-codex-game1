import art from "@/data/forestCinderbackSparrow.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const poses = art.frames.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 6, y - 4),
);

export function drawCinderbackSparrow(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute ||
    distance(state.player, art.cell) <= 2
  )
    return;
  const phase = tick % 4;
  const hop = phase >= 1.25 && phase < 1.75;
  const scratch = phase >= 1.75 && phase < 2.5;
  const dx = hop ? 3 : scratch ? -2 : 0;
  for (const pixel of poses[hop ? 1 : scratch ? 2 : 0]) {
    rect(pixel.color, pixel.x + dx, pixel.y - (hop ? 2 : 0), 1);
  }
  if (scratch) {
    rect("#c68c53", x - 8, y + 3, 1);
    rect("#c68c53", x - 10, y + 1, 1);
  }
}
