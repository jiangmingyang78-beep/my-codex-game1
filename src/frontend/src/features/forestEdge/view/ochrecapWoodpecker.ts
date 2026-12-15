import art from "@/data/forestOchrecapWoodpecker.json";
import { type ForestState, belt } from "../sim/state";
import { distance } from "../sim/terrain";
import { center, type makeRect } from "./pixelArt";

const [x, y] = center(art.pine);
const [from, until] = art.activeMinutes;
const tree = belt.findIndex((tile) => distance(tile, art.pine) === 0);
const palette: Partial<Record<string, string>> = art.palette;
const pixels = art.art.flatMap((line, dy) =>
  Array.from(line).flatMap((symbol, dx) => {
    const color = palette[symbol];
    return color ? [{ dx, dy, color }] : [];
  }),
);

export function drawOchrecapWoodpecker(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  if (
    state.night ||
    state.cuts[tree] ||
    state.minute < from ||
    state.minute >= until ||
    distance(state.player, art.pine) <= 2
  )
    return;

  const beat = Math.floor(tick * 6) % 18;
  const tap = beat === 10 || beat === 12;
  for (const { dx, dy, color } of pixels)
    rect(color, x + 2 + dx - Number(tap && dy < 4), y - 11 + dy, 1);
  if (beat === 11 || beat === 13 || beat === 14) {
    const fall = beat - 11;
    rect("#ab8255", x + 1, y - 4 + fall, 1);
    rect("#ab8255", x + 3 + fall, y - 5 + fall, 1);
  }
}
