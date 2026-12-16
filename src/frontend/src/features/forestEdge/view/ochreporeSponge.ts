import art from "@/data/forestOchreporeSponge.json";
import type { makeRect } from "./pixelArt";

export function drawOchreporeSponge(
  rect: ReturnType<typeof makeRect>,
  tick: number,
) {
  const [x, y] = art.anchor;
  for (const patch of art.patches)
    for (const [dx, dy, width] of patch.strips)
      rect(patch.ink, x + dx, y + dy, width);
  const phase = Math.floor(tick * 4) % 16;
  const point = art.current.points[phase - 4];
  if (point) rect(art.current.ink, x + point[0], y + point[1], 1);
}
