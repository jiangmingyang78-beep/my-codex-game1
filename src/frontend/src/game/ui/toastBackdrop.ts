import type Phaser from "phaser";

type BackdropTheme = {
  bgColor: number;
  bgAlpha: number;
  borderInner: number;
  borderOuter: number;
  accentWidth: number;
};
type Shape = { width: number; height: number };
type BackdropPaint = BackdropTheme &
  Shape & { x: number; y: number; accent: number; commandCount: number };

const paints = new WeakMap<Phaser.GameObjects.Graphics, BackdropPaint>();

export function paintToastBackdrop(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  { width, height }: Shape,
  { bgColor, bgAlpha, borderInner, borderOuter, accentWidth }: BackdropTheme,
  accent: number,
): void {
  const old = paints.get(graphics);
  if (
    old &&
    old.x === x &&
    old.y === y &&
    old.width === width &&
    old.height === height &&
    old.bgColor === bgColor &&
    old.bgAlpha === bgAlpha &&
    old.borderInner === borderInner &&
    old.borderOuter === borderOuter &&
    old.accentWidth === accentWidth &&
    old.accent === accent &&
    old.commandCount === graphics.commandBuffer.length
  ) {
    return;
  }

  graphics.clear();
  graphics.fillStyle(bgColor, bgAlpha);
  graphics.fillRect(x, y, width, height);
  graphics.lineStyle(2, borderInner, 1);
  graphics.strokeRect(x + 3, y + 3, width - 6, height - 6);
  graphics.lineStyle(2, borderOuter, 1);
  graphics.strokeRect(x + 1, y + 1, width - 2, height - 2);
  graphics.fillStyle(accent, 1);
  graphics.fillRect(x + 4, y + 4, accentWidth, height - 8);
  paints.set(graphics, {
    x,
    y,
    width,
    height,
    bgColor,
    bgAlpha,
    borderInner,
    borderOuter,
    accentWidth,
    accent,
    commandCount: graphics.commandBuffer.length,
  });
}
