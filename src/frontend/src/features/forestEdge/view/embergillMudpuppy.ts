import art from "@/data/forestEmbergillMudpuppy.json";
import type { Point } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, compileIndexedPose, type makeRect } from "./pixelArt";

const [x, y] = center(art.cell);
const poses = art.poses.map((rows) =>
  compileIndexedPose(rows, art.palette, x - 7, y - 4),
);

export function drawEmbergillMudpuppy(
  rect: ReturnType<typeof makeRect>,
  at: Point,
  tick: number,
) {
  rect("#314742", x - 11, y + 4, 18, 3);
  rect("#516256", x - 9, y + 3, 16, 1);
  if (distance(at, art.cell) <= 2) return;
  const breathe = Math.floor(tick * 8) % 40 >= 29;
  for (const pixel of poses[Number(breathe)])
    rect(pixel.color, pixel.x, pixel.y, 1);
}
