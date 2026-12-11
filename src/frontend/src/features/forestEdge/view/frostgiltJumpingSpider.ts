import art from "@/data/forestFrostgiltJumpingSpider.json";
import type { ForestState } from "../sim/state";
import { center, type makeRect } from "./pixelArt";

const [rockX, rockY] = art.rock;
const [left, base] = center({ x: rockX, y: rockY });
const palette: Partial<Record<string, string>> = art.palette;
const poses = art.frames.map((frame) =>
  frame.flatMap((row, y) =>
    Array.from(row).flatMap((key, x) => {
      const color = palette[key];
      return color ? [{ x: left - 6 + x, y: base - 8 + y, color }] : [];
    }),
  ),
);

export function drawFrostgiltJumpingSpider(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < 660 || state.minute >= 900) return;
  // A short hop between two holds; tick zero is the static pose.
  const phase = tick % 7;
  const inAir = (phase >= 2 && phase < 2.5) || (phase >= 4.5 && phase < 5);
  const shift = inAir ? 1 : phase >= 2.5 && phase < 4.5 ? 3 : 0;
  for (const pixel of poses[Number(inAir)]) {
    rect(pixel.color, pixel.x + shift, pixel.y - Number(inAir), 1);
  }
}
