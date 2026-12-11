import { type ForestState, landmarks } from "../sim/state";
import { center, type makeRect } from "./pixelArt";

// Original Amberback Hoverfly: silver wing strokes around a banded abdomen.
const poses = [
  [
    "..........",
    ".sw....ws.",
    "swWw..wWws",
    "..wdAAdw..",
    "....aa....",
    "....dd....",
  ],
  [
    "..........",
    "...s..s...",
    "..sWdwWs..",
    "...wAAd...",
    "...waaw...",
    "....dd....",
  ],
] as const;
const colors: Readonly<Record<string, string>> = {
  s: "#687c77",
  w: "#99b4ad",
  W: "#d5e4cf",
  d: "#403630",
  A: "#f5b766",
  a: "#b97141",
};
const xOffsets = [0, 2, 4, 4, 2, 0, -2, -2];
const yOffsets = [0, 0, -1, -2, -2, -1, 0, 0];
const [berryX, berryY] = center(landmarks.berry);

export function drawBerryHoverfly(
  rect: ReturnType<typeof makeRect>,
  state: Pick<ForestState, "night" | "plants">,
  tick: number,
) {
  if (state.night || state.plants.berry.age === 0) return;
  const drift = Math.floor(tick * 4) % xOffsets.length;
  const frame = poses[Math.floor(tick * 8) % poses.length];
  const x = berryX + 3 + xOffsets[drift];
  const y = berryY - 16 + yOffsets[drift];
  for (const [row, line] of frame.entries())
    for (let column = 0; column < line.length; column++) {
      const color = colors[line[column]];
      if (color) rect(color, x + column, y + row, 1);
    }
}
