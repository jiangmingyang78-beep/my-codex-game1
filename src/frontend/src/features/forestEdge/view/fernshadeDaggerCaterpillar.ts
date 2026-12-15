import art from "@/data/forestFernshadeDaggerCaterpillar.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.leaf);
const [from, until] = art.activeMinutes;
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 4, y),
);

export function drawFernshadeDaggerCaterpillar(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  const feeding = Math.floor(tick * 8) % 32 >= 24;
  if (distance(state.player, art.leaf) > 2)
    for (const pixel of poses[Number(feeding)])
      rect(pixel.color, pixel.x, pixel.y, 1);
  rect("#48614a", x - 5, y - 2, 11, 2);
  rect("#657957", x - 3, y - 4, 7, 2);
  rect("#8c9b66", x - 2, y - 2, 6, 1);
  rect("#615b42", x + 6, y - 2, 2, 1);
}
