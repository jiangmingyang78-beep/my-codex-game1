import art from "@/data/forestReedglassDamselfly.json";
import type { ForestState } from "../sim/state";
import { exposed, geography, shores } from "../sim/waterState";
import { center, type makeRect } from "./pixelArt";

const inks: Record<string, string> = art.palette;
const poses = art.frames.map((lines) =>
  lines.flatMap((line, y) =>
    [...line].flatMap((code, x) =>
      code === "." ? [] : [{ ink: inks[code], x: x - 5, y: y - 3 }],
    ),
  ),
);

function drawReedglassDamselfly(
  rect: ReturnType<typeof makeRect>,
  x: number,
  y: number,
  tick: number,
) {
  const phase = tick % 5;
  const flight = phase >= 2 && phase < 3.5;
  const arc = flight ? Math.sin(((phase - 2) / 1.5) * Math.PI) : 0;
  const left = x + Math.round(arc * 5);
  const top = y - Math.round(arc * 4);
  for (const pixel of poses[flight ? 1 : 0])
    rect(pixel.ink, left + pixel.x, top + pixel.y, 1);
}

export function drawReedglassNurseries(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night) return;
  for (const side of shores) {
    if (!state.water.pools[side].nursery || !exposed(state.day, side)) continue;
    const [x, y] = center(geography.shore[side].bank);
    drawReedglassDamselfly(rect, x + 9, y - 10, tick);
  }
}
