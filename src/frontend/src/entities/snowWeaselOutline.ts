import type Phaser from "phaser";

export const OUTLINE_ENEMY = "snow_weasel";
export const OUTLINE_TEXTURE = "enemy:snow_weasel:windup-outline";

/** Four neighboring pixels define a one-pixel exterior, including across the source canvas edge. */
export function makeSnowWeaselOutline(
  source: HTMLCanvasElement | HTMLImageElement,
  tone: readonly number[] = [253, 218, 161, 255],
  wash = false,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = source.width + 2;
  canvas.height = source.height + 2;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 1, 1);
  const { width, height } = canvas;
  const mask = ctx.getImageData(0, 0, width, height).data;
  const outline = ctx.createImageData(width, height);
  const opaque = (x: number, y: number) =>
    x >= 0 &&
    x < width &&
    y >= 0 &&
    y < height &&
    mask[(y * width + x) * 4 + 3] >= 128;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (opaque(x, y)) continue;
      if (
        opaque(x - 1, y) ||
        opaque(x + 1, y) ||
        opaque(x, y - 1) ||
        opaque(x, y + 1)
      ) {
        outline.data.set(tone, (y * width + x) * 4);
      } else if (
        wash &&
        (opaque(x - 1, y - 1) ||
          opaque(x + 1, y - 1) ||
          opaque(x - 1, y + 1) ||
          opaque(x + 1, y + 1))
      ) {
        outline.data.set([tone[0], tone[1], tone[2], 104], (y * width + x) * 4);
      }
    }
  ctx.putImageData(outline, 0, 0);
  return canvas;
}

export function alignSnowWeaselOutline(
  outline: Phaser.GameObjects.Image,
  sprite: Phaser.GameObjects.Sprite,
  depthOffset = 0.01,
): void {
  outline
    .setOrigin(
      (sprite.displayOriginX + 1) / outline.width,
      (sprite.displayOriginY + 1) / outline.height,
    )
    .setFlipX(sprite.flipX)
    .setPosition(sprite.x, sprite.y)
    .setDepth(sprite.depth + depthOffset)
    .setAlpha(sprite.alpha)
    .setVisible(true);
}
