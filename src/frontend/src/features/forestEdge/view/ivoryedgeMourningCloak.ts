import art from "@/data/forestIvoryedgeMourningCloak.json";
import { type ForestState, belt } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.stump);
const [from, until] = art.activeMinutes;
const stump = belt.findIndex((cell) => distance(cell, art.stump) === 0);
const poses = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawIvoryedgeMourningCloak(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  const cut = state.cuts[stump];
  if (
    !cut ||
    state.day > cut + 1 ||
    state.saplings[stump] ||
    state.night ||
    state.minute < from ||
    state.minute >= until
  )
    return;

  // Basking uses the open wings; a passing shadow makes the butterfly fold them.
  const folded =
    distance(state.player, art.stump) <= 2 || Math.floor(tick * 4) % 12 >= 9;
  for (const pixel of poses[Number(folded)])
    rect(pixel.color, x - 5 + pixel.x, y - 9 + pixel.y, 1);
}
