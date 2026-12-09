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
