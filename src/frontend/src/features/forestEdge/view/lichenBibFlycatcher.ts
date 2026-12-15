import art from "@/data/forestLichenBibFlycatcher.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const poses = art.frames.map((rows) =>
  compileIndexedPose(rows, art.palette, -5),
);

export function drawLichenBibFlycatcher(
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

  const step = (Math.floor(tick * 8) % 40) - 18;
  const [dx, dy, pose] = art.flight[step] ?? art.flight[0];
  const returning = step >= 5 && step < 9;
  for (const pixel of poses[pose])
    rect(
      pixel.color,
      x + dx + (returning ? -pixel.x : pixel.x),
      y + art.perchOffsetY + dy + pixel.y,
      1,
    );
}
