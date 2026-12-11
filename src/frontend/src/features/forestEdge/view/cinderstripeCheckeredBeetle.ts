import art from "@/data/forestCinderstripeCheckeredBeetle.json";
import { type ForestState, belt } from "../sim/state";
import { center, type makeRect } from "./pixelArt";

const [treeX, treeY] = art.tree;
const tree = belt.findIndex(({ x, y }) => x === treeX && y === treeY);
const [x, y] = center({ x: treeX, y: treeY });
const palette: Partial<Record<string, string>> = art.palette;
const pixels = art.rows.flatMap((row, dy) =>
  Array.from(row).flatMap((symbol, dx) => {
    const color = palette[symbol];
    return color ? [{ x: x - 6 + dx, y: y + 5 + dy, color }] : [];
  }),
);

export function drawCinderstripeCheckeredBeetle(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  const cutDay = state.cuts[tree];
  if (
    !cutDay ||
    state.day <= cutDay ||
    state.saplings[tree] ||
    state.night ||
    state.minute < 600 ||
    state.minute >= 960
  )
    return;
  // Two short steps, a pause, then back under the stump. Tick 0 stays still.
  const beat = tick % 5;
  const step = Number(beat >= 1 && beat < 4) + Number(beat >= 2 && beat < 3);
  for (const pixel of pixels) rect(pixel.color, pixel.x + step, pixel.y, 1);
}
