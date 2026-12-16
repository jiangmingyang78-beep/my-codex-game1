import art from "@/data/forestSiltToeWaterBat.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const frames = art.frames.map((rows) =>
  compileIndexedPose(rows, art.palette, -6),
);

export function drawSiltToeWaterBat(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    !state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute ||
    distance(state.player, art.cell) <= 3
  )
    return;

  const beat = Math.floor(tick * 8) % art.pass.length;
  const [dx, dy, frame, direction] = art.pass[beat];
  for (const pixel of frames[frame]) {
    rect(pixel.color, x + dx + direction * pixel.x, y + dy + pixel.y, 1);
  }
  // The feet touch the channel on beat 4; the small wake lags behind.
  if (beat >= 4 && beat <= 6) {
    const spread = beat - 4;
    rect("#8daca7", x + 12 - spread, y + 1, 2 + spread * 2);
    if (spread > 0) rect("#688b8e", x + 13 - spread, y + 3, 2 + spread);
  }
}
