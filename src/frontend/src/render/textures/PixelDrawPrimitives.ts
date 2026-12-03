import { type Material, palette } from "./PaletteSystem";
const bayer = [
  [0, 2, 3, 1],
  [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
];
export function threshold(x: number, y: number, size: 2 | 4) {
  return (
    (bayer[size === 2 ? 0 : 1][(y % size) * size + (x % size)] + 0.5) /
    (size * size)
  );
}
export function noise(x: number, y: number, seed: number) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export class Surface {
  readonly image: ImageData;
  constructor(readonly size: number) {
    this.image = new ImageData(size, size);
  }
  dot(x: number, y: number, material: Material, level: number, alpha = 255) {
    if (x < 0 || x >= this.size || y < 0 || y >= this.size) return;
    const rgb = Number.parseInt(palette[material][level], 16);
    const i = 4 * (y * this.size + x);
    const p = this.image.data;
    p[i] = rgb >>> 16;
    p[i + 1] = (rgb >>> 8) & 255;
    p[i + 2] = rgb & 255;
    p[i + 3] = alpha;
  }
  // Upper-left bevel and cool lower-right selective outline.
  bevel(x: number, y: number, w: number, h: number, m: Material) {
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) {
        const edge = dx === w - 1 || dy === h - 1;
        this.dot(
          x + dx,
          y + dy,
          m,
          edge ? 0 : dx === 0 || dy === 0 ? 4 : dy === h - 2 ? 1 : 2,
        );
      }
  }
  shadow(cx: number, y: number, rx: number) {
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / 5 <= 1)
          this.dot(cx + dx, y + dy, "metal", 0, 110);
      }
  }
}
