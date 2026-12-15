import art from "@/data/forestSiltcrownCrane.json";
import type { ForestState } from "../sim/state";
import { exposed } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center({ x: art.tile[0], y: art.tile[1] });
const frames = art.frames.map((rows) => compileIndexedPose(rows, art.palette));

export function drawSiltcrownCrane(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || !exposed(state.day, "south")) return;
  const beat = tick % 5;
  const probe = beat >= 2 && beat < 3.5;
  for (const { x: dx, y: dy, color } of frames[Number(probe)])
    rect(color, x - 8 + dx, y - 16 + dy, 1);
}
