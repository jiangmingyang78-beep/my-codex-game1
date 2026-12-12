import type { IceFishingState } from "@/systems/survival/iceFishing";

type Fill = readonly [
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
];

const hole: readonly Fill[] = [
  ["#c6e2eb", -6, -4, 12, 8],
  ["#7bacc3", -7, -2, 14, 5],
  ["#13344c", -5, -3, 10, 6],
  ["#205b73", -4, -1, 8, 3],
  ["#85c5d7", -4, 2, 3, 1],
];
const idle: readonly Fill[] = [["#5e9cb5", 1, -1, 3, 1]];
const waiting: readonly Fill[] = [
  ["#f9deb4", -1, -4, 2, 1],
  ["#ef927c", -1, -3, 2, 2],
  ["#91d2e1", 2, 0, 3, 1],
];
const bite: readonly Fill[] = [
  ["#f69882", -1, 0, 2, 1],
  ["#c1eef3", -6, -2, 3, 1],
  ["#c1eef3", 3, 1, 3, 1],
  ["#182636", -3, -17, 6, 11],
  ["#fff0b5", -1, -16, 2, 5],
  ["#fff0b5", -1, -9, 2, 2],
];

function paint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fills: readonly Fill[],
  offsetY = 0,
) {
  let previousColor: string | undefined;
  for (let i = 0; i < fills.length; i++) {
    const fill = fills[i];
    if (fill[0] !== previousColor) {
      ctx.fillStyle = fill[0];
      previousColor = fill[0];
    }
    ctx.fillRect(x + fill[1], y + (fill[2] + offsetY), fill[3], fill[4]);
  }
}

export function drawIceFishingHole(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  phase: IceFishingState["phase"],
  time: number,
  reducedMotion: boolean,
) {
  paint(ctx, x, y, hole);
  if (phase === "waiting") {
    const bob = reducedMotion ? 0 : Math.round(Math.sin(time * 6));
    paint(ctx, x, y, waiting, bob);
  } else {
    paint(ctx, x, y, phase === "idle" ? idle : bite);
  }
}
