import art from "@/data/forestTarnstripeGarterSnake.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.rock);
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, -8),
);

export function drawTarnstripeGarterSnake(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute
  )
    return;
  const approach = distance(state.player, art.rock);
  if (approach <= 2) return;
  const alert = approach <= 4;
  const facing = alert && state.player.x < art.rock.x ? -1 : 1;
  for (const pixel of poses[Number(alert)])
    rect(pixel.color, x + facing * pixel.x, y + 3 + pixel.y, 1);

  const beat = Math.floor(tick * 8) % 24;
  if (beat === 12 || (alert && beat === 13)) {
    const tongueY = y + (alert ? 4 : 6);
    rect("#b08573", x + (facing > 0 ? 7 : -9), tongueY, 2);
    rect("#b08573", x + facing * 9, tongueY + 1, 1);
  }
}
