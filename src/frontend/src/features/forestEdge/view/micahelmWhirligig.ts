import art from "@/data/forestMicahelmWhirligig.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const pixels = compileIndexedPose(art.body, art.palette, -2, -1);

export function drawMicahelmWhirligig(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute ||
    !art.waterDays.includes(waterDay(state.day)) ||
    distance(state.player, art.cell) <= 3
  )
    return;

  const step = Math.floor(tick * 4) % art.orbit.length;
  const [dx, dy] = art.orbit[step];
  const [otherX, otherY] =
    art.orbit[(art.orbit.length - step) % art.orbit.length];
  if (tick > 0) {
    const [prevX, prevY] =
      art.orbit[(step + art.orbit.length - 1) % art.orbit.length];
    const [nextX, nextY] =
      art.orbit[(art.orbit.length - step + 1) % art.orbit.length];
    rect(art.wake, x - 6 + prevX, y - 2 + prevY, 2);
    rect(art.wake, x + 6 + nextX, y + 2 + nextY, 2);
  }
  for (const pixel of pixels) {
    rect(pixel.color, x - 6 + dx + pixel.x, y - 2 + dy + pixel.y, 1);
    rect(pixel.color, x + 6 + otherX - pixel.x, y + 2 + otherY + pixel.y, 1);
  }
}
