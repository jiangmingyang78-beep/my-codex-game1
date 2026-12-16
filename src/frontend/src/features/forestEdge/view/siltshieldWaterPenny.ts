import art from "@/data/forestSiltshieldWaterPenny.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const pixels = compileIndexedPose(art.body, art.palette, x - 3, y - 2);

export function drawSiltshieldWaterPenny(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  rect("#344d4b", x - 5, y - 4, 11, 8);
  rect("#4b6460", x - 4, y - 5, 9, 1);
  rect("#3d5853", x - 4, y + 4, 8, 1);
  if (
    state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute ||
    distance(state.player, art.cell) <= 2
  )
    return;

  const phase = Math.floor(tick * 2) % 6;
  const climb =
    phase === 2 || phase === 3 ? 2 : phase === 1 || phase === 4 ? 1 : 0;
  for (const pixel of pixels) rect(pixel.color, pixel.x, pixel.y - climb, 1);
}
