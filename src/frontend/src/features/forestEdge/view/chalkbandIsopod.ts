import art from "@/data/forestChalkbandIsopod.json";
import { compileIndexedPose, type makeRect } from "./pixelArt";

const frames = art.poses.map((rows) => compileIndexedPose(rows, art.palette));

export function drawChalkbandIsopod(
  rect: ReturnType<typeof makeRect>,
  tick: number,
) {
  const [left, top] = art.origin;
  const phase = tick % 5;
  const walking = phase >= 2 && phase < 3.5;
  const dx = walking ? 2 + (Math.floor(tick * 4) % 2) : 0;
  const frame = frames[Number(walking && dx === 3)];
  for (const { x, y, color } of frame) rect(color, left + dx + x, top + y, 1);
}
