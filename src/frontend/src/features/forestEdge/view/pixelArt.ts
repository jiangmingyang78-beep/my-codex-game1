import type { Point } from "../sim/state";

export const tileSize = 16;

export function center(point: Point) {
  return [point.x * tileSize + 8, point.y * tileSize + 8];
}

export function makeRect(context: CanvasRenderingContext2D) {
  return (color: string, x: number, y: number, width: number, height = 1) => {
    context.fillStyle = color;
    context.fillRect(Math.floor(x), Math.floor(y), width, height);
  };
}

export const rand = (x: number, y: number, n: number) => {
  const v =
    Math.imul(x + 85, 375985) ^
    Math.imul(y + 211, 668299) ^
    Math.imul(n + 4, 1686049);
  return (((v ^ (v >>> 11)) >>> 0) % 997) / 997;
};

export function compileIndexedPose(
  rows: readonly string[],
  palette: Readonly<Partial<Record<string, string>>>,
  left = 0,
  top = 0,
) {
  const pixels: { x: number; y: number; color: string }[] = [];
  for (let y = 0; y < rows.length; y++) {
    let x = 0;
    for (const mark of rows[y]) {
      const color = palette[mark];
      if (color) pixels.push({ x: left + x, y: top + y, color });
      x++;
    }
  }
  return pixels;
}
