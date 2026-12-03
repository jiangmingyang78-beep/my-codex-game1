const coverageColors = [
  [255, 200, 96],
  [87, 211, 243],
  [190, 141, 255],
  [255, 115, 100],
  [150, 234, 125],
] as const;
type CoverageMode = "auto" | "light" | "influence" | "automation" | "off";

export function nextCoverageMode(mode: CoverageMode): CoverageMode {
  if (mode === "light") return "influence";
  if (mode === "influence") return "automation";
  if (mode === "automation") return "off";
  return "light";
}

export class CoverageGrid {
  private cells: Uint8Array;
  private left = 0;
  private top = 0;
  constructor(
    readonly width: number,
    readonly height: number,
    private readonly tile: number,
  ) {
    this.cells = new Uint8Array(width * height * coverageColors.length);
  }

  clear(left: number, top: number): void {
    this.left = left;
    this.top = top;
    this.cells.fill(0);
  }

  add(px: number, py: number, radius: number, layer: number): void {
    if (radius <= 0) return;
    const { left, top, width, height, tile, cells } = this;
    const right = Math.min(left + width - 1, Math.floor((px + radius) / tile));
    const bottom = Math.min(top + height - 1, Math.floor((py + radius) / tile));
    for (
      let y = Math.max(top, Math.floor((py - radius) / tile));
      y <= bottom;
      y++
    ) {
      for (
        let x = Math.max(left, Math.floor((px - radius) / tile));
        x <= right;
        x++
      ) {
        const sq = ((x + 0.5) * tile - px) ** 2 + ((y + 0.5) * tile - py) ** 2;
        if (sq > radius ** 2) continue;
        const i =
          ((y - top) * width + x - left) * coverageColors.length + layer;
        cells[i] = Math.min(3, cells[i] + 1);
      }
    }
  }

  paint(
    tile: (x: number, y: number, color: number, alpha: number) => void,
  ): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const start = (y * this.width + x) * coverageColors.length;
        let r = 0;
        let g = 0;
        let b = 0;
        let total = 0;
        for (const [i, rgb] of coverageColors.entries()) {
          const count = this.cells[start + i];
          r += rgb[0] * count;
          g += rgb[1] * count;
          b += rgb[2] * count;
          total += count;
        }
        if (!total) continue;
        const color =
          (Math.round(r / total) << 16) |
          (Math.round(g / total) << 8) |
          Math.round(b / total);
        tile(
          x + this.left,
          y + this.top,
          color,
          Math.min(0.57, 0.19 + total * 0.11),
        );
      }
    }
  }
}
