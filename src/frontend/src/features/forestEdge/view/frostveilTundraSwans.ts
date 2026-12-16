import art from "@/data/forestFrostveilTundraSwans.json";
import type { ForestState } from "../sim/state";
import { distance } from "../sim/terrain";
import { waterDay } from "../sim/waterState";
import { center, type makeRect } from "./pixelArt";

const [firstDay, lastDay] = art.waterDays;
const [from, until] = art.activeMinutes;
const palette: Partial<Record<string, string>> = art.palette;
const birds = art.cells.map((cell, index) => {
  const [x, y] = center(cell);
  return {
    cell,
    waveX: x - (index === 0 ? -3 : 10),
    waveY: y + 3,
    poses: art.poses.map((rows) =>
      rows.flatMap((row, dy) =>
        Array.from(row).flatMap((mark, dx) => {
          const color = palette[mark];
          const px = index === 0 ? dx : 16 - dx;
          return color ? [{ x: x - 8 + px, y: y - 7 + dy, color }] : [];
        }),
      ),
    ),
  };
});

export function drawFrostveilTundraSwans(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (state.night || state.minute < from || state.minute >= until) return;
  const day = waterDay(state.day);
  if (day < firstDay || day > lastDay) return;
  const phase = Math.floor(tick * 8) % 48;
  for (let i = 0; i < birds.length; i++) {
    const { cell, poses, waveX, waveY } = birds[i];
    if (distance(state.player, cell) <= 2) continue;
    const dip = i === 0 ? phase >= 12 && phase < 19 : phase >= 29 && phase < 36;
    if (dip) rect("#7a9ca8", waveX, waveY, 6, 1);
    for (const pixel of poses[Number(dip)])
      rect(pixel.color, pixel.x, pixel.y, 1);
  }
}
