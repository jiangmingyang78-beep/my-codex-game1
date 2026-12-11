import art from "@/data/forestFlintgreenGroundBeetle.json";
import type { ForestState } from "../sim/state";
import { center, type makeRect } from "./pixelArt";

const [rockX, rockY] = art.rock;
const [x, y] = center({ x: rockX, y: rockY });
const palette: Partial<Record<string, string>> = art.palette;
const pixels = art.rows.flatMap((row, dy) =>
  Array.from(row).flatMap((symbol, dx) => {
    const color = palette[symbol];
    return color ? [{ x: x - 6 + dx, y: y + 2 + dy, color }] : [];
  }),
);

export function drawFlintgreenGroundBeetle(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  const { player, minute, night } = state;
  if (night || minute < 930 || minute >= 1080) return;
  if (Math.abs(player.x - rockX) + Math.abs(player.y - rockY) <= 1) return;
  // A short, level scurry along the stone edge with a longer sheltered hold.
  const beat = tick % 6;
  const step = beat >= 2 && beat < 3.5 ? 2 : beat >= 1 && beat < 4.5 ? 1 : 0;
  for (const pixel of pixels) rect(pixel.color, pixel.x + step, pixel.y, 1);
}
