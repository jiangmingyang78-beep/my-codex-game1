import art from "@/data/forestRidgethreadLizard.json";
import type { ForestState } from "../sim/state";
import { center, type makeRect } from "./pixelArt";

const palette: Partial<Record<string, string>> = art.palette;
const [x, y] = center({ x: art.tile[0], y: art.tile[1] });
const frames = art.frames.map((rows) =>
  rows.flatMap((row, dy) =>
    Array.from(row).flatMap((symbol, dx) => {
      const color = palette[symbol];
      return color ? [{ x: x + dx - 5, y: y + dy - 6, color }] : [];
    }),
  ),
);

export function drawRidgethreadLizard(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  const [open, close] = art.baskMinutes;
  if (state.night || state.minute < open || state.minute >= close) return;
  const beat = tick % 5;
  const tailFlick = beat >= 3.75 && beat < 4.25;
  for (const pixel of frames[Number(tailFlick)])
    rect(pixel.color, pixel.x, pixel.y, 1);
}
