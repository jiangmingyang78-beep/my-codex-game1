import art from "@/data/forestCopperloopInchworm.json";
import type { ForestState } from "../sim/state";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [pineX, pineY] = art.pine;
const [opens, closes] = art.activeMinutes;
const [x, y] = center({ x: pineX, y: pineY });
const poses = art.frames.map((rows) => compileIndexedPose(rows, art.palette));

export function drawCopperloopInchworm(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < opens || state.minute >= closes) return;
  const player = state.player;
  if (Math.abs(player.x - pineX) + Math.abs(player.y - pineY) <= 2) return;

  // Lift the middle onto the next twig scale, then stretch the head forward.
  // Reduced-motion rendering sends tick zero and holds the opening pose.
  const pose = poses[Math.floor(tick * 2.5) % poses.length];
  for (const pixel of pose)
    rect(pixel.color, x + 1 + pixel.x, y - 10 + pixel.y, 1);
}
