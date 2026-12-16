import art from "@/data/forestFrostspotLadybird.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const [from, until] = art.activeMinutes;
const shell = compileIndexedPose(art.shell, art.palette);

export function drawFrostspotLadybird(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  if (distance(state.player, art.cell) <= 2) return;
  const phase = Math.floor(tick * 5) % art.climb.length;
  const top = y - 10 - art.climb[phase];
  for (const { x: dx, y: dy, color } of shell)
    rect(color, x - 3 + dx, top + dy, 1);
  if (phase % 2) rect("#514247", x + 2, top + 6, 1);
}
