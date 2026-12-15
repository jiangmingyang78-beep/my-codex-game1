import art from "@/data/forestSedgecheekPika.json";
import type { ForestState } from "../sim/state";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [rockX, rockY] = art.rock;
const [fromMinute, untilMinute] = art.activeMinutes;
const [baseX, baseY] = center({ x: rockX, y: rockY });
const poses = art.frames.map((rows) => compileIndexedPose(rows, art.palette));

export function drawSedgecheekPika(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < fromMinute || state.minute >= untilMinute)
    return;
  const { x, y } = state.player;
  if (Math.abs(x - rockX) + Math.abs(y - rockY) <= 2) return;

  // Carry a tuft toward the rock, then turn and go back empty. Tick zero
  // retains the resting carrying pose under reduced motion.
  const step = Math.floor(tick * 2) % 14;
  const returning = step >= 7;
  const shift = returning ? 13 - step : step;
  for (const pixel of poses[Number(returning)]) {
    rect(
      pixel.color,
      baseX - 14 + shift + (returning ? 10 - pixel.x : pixel.x),
      baseY - 7 + pixel.y,
      1,
    );
  }
}
