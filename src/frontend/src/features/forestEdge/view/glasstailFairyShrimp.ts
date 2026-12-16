import art from "@/data/forestGlasstailFairyShrimp.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { exposed, geography } from "../sim/waterState";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const cell = geography.shore.north.bed;
const [x, y] = center(cell);
const poses = art.frames.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 4, y - 3),
);

export function drawGlasstailFairyShrimp(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.minute < art.fromMinute ||
    state.minute >= art.untilMinute ||
    exposed(state.day, "north") ||
    distance(state.player, cell) <= 2
  )
    return;
  const stroke = Math.floor(tick * 4) % poses.length;
  const drift = stroke === 1 ? 1 : stroke === 2 ? -1 : 0;
  for (const pixel of poses[stroke])
    rect(pixel.color, pixel.x + drift, pixel.y, 1);
}
