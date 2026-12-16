import art from "@/data/forestPalesailMayfly.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, -5, -8),
);

export function drawPalesailMayfly(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  const minute = state.minute;
  if (
    state.night ||
    minute < art.fromMinute ||
    minute >= art.untilMinute ||
    !art.tideDays.includes(waterDay(state.day)) ||
    distance(state.player, art.cell) <= 3
  )
    return;

  const molted = minute >= art.moltMinute;
  const flying = minute >= art.flightMinute;
  const frame = Math.floor(tick * 8) % 8;
  // The empty husk stays on the mooring post while the adult leaves.
  if (molted) {
    rect("#a88054", x - 1, y + 2, 2, 1);
    rect("#725940", x, y + 1, 1, 3);
  }
  const dx = flying ? (frame <= 4 ? frame : 8 - frame) : 0;
  const dy = flying ? -5 - dx : 0;
  const pose = !molted ? 0 : flying && frame % 2 === 1 ? 2 : 1;
  for (const pixel of poses[pose])
    rect(pixel.color, x + dx + pixel.x, y + dy + pixel.y, 1);
}
