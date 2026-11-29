import type { IceFishingState } from "@/systems/survival/iceFishing";

export function drawIceFishingHole(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  phase: IceFishingState["phase"],
  time: number,
  reducedMotion: boolean,
) {
  const fill = (
    color: string,
    dx: number,
    dy: number,
    w: number,
    h: number,
  ) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  };
  fill("#c6e2eb", -6, -4, 12, 8);
  fill("#7bacc3", -7, -2, 14, 5);
  fill("#13344c", -5, -3, 10, 6);
  fill("#205b73", -4, -1, 8, 3);
  fill("#85c5d7", -4, 2, 3, 1);
  if (phase === "idle") {
    fill("#5e9cb5", 1, -1, 3, 1);
    return;
  }
  const bob = reducedMotion ? 0 : Math.round(Math.sin(time * 6));
  if (phase === "waiting") {
    fill("#f9deb4", -1, -4 + bob, 2, 1);
    fill("#ef927c", -1, -3 + bob, 2, 2);
    fill("#91d2e1", 2, bob, 3, 1);
    return;
  }
  fill("#f69882", -1, 0, 2, 1);
  fill("#c1eef3", -6, -2, 3, 1);
  fill("#c1eef3", 3, 1, 3, 1);
  fill("#182636", -3, -17, 6, 11);
  fill("#fff0b5", -1, -16, 2, 5);
  fill("#fff0b5", -1, -9, 2, 2);
}
