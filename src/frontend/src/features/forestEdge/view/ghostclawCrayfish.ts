import art from "@/data/forestGhostclawCrayfish.json";
import { compileIndexedPose, type makeRect } from "./pixelArt";

const frames = art.frames.map((rows) => compileIndexedPose(rows, art.palette));

export function drawGhostclawCrayfish(
  rect: ReturnType<typeof makeRect>,
  tick: number,
) {
  const phase = tick % 6;
  const raised = phase >= 2 && phase < 3.25;
  const offset = phase >= 2 && phase < 4 ? 3 : 0;
  for (const pixel of frames[Number(raised)])
    rect(pixel.color, 321 + offset + pixel.x, 177 + pixel.y, 1);
}
