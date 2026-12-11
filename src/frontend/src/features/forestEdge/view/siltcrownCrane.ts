import art from "@/data/forestSiltcrownCrane.json";
import type { ForestState } from "../sim/state";
import { exposed } from "../sim/waterState";
import { center, type makeRect } from "./pixelArt";

const colors: Partial<Record<string, string>> = art.palette;
const [x, y] = center({ x: art.tile[0], y: art.tile[1] });
const frames = art.frames.map((rows) =>
  rows.flatMap((row, dy) =>
    Array.from(row).flatMap((symbol, dx) => {
      const color = colors[symbol];
      return color ? [{ dx, dy, color }] : [];
    }),
  ),
);

export function drawSiltcrownCrane(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || !exposed(state.day, "south")) return;
  const beat = tick % 5;
  const probe = beat >= 2 && beat < 3.5;
  for (const { dx, dy, color } of frames[Number(probe)])
    rect(color, x - 8 + dx, y - 16 + dy, 1);
}
