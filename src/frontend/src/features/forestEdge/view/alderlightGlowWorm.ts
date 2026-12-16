import art from "@/data/forestAlderlightGlowWorm.json";
import { type ForestState, belt } from "../sim/state";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [tx, ty] = art.tree;
const tree = belt.findIndex((point) => point.x === tx && point.y === ty);
const [x, y] = center({ x: tx, y: ty });
const frames = art.frames.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 3, y + 3),
);

export function drawAlderlightGlowWorm(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (!state.night || state.cuts[tree] !== 0) return;
  // Keep the glow soft and slow; tick 0 is the reduced-motion pose.
  const beat = tick % 6;
  for (const pixel of frames[Number(beat >= 2 && beat < 3.5)])
    rect(pixel.color, pixel.x, pixel.y, 1);
}
