import type { LightGrid } from "@/systems/world/lightGrid";
import { TILE, type World } from "@/systems/world/worldTypes";

type Surface = Pick<World, "tiles" | "widthTiles" | "heightTiles">;
type Paint = {
  clear(): void;
  fillStyle(color: number, alpha: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  destroy(): void;
};

const sides = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

/** Retain world-space draw commands across camera motion and halo flicker. */
export class TorchRims {
  private grid?: LightGrid;
  private world?: Surface;
  private revision = -1;
  private cx = 0;
  private cy = 0;
  private radius = 0;
  private color = -1;

  constructor(private readonly paint: Paint) {}

  sync(
    world: Surface,
    grid: LightGrid,
    cx: number,
    cy: number,
    radius: number,
    color: number,
  ): void {
    if (!(radius > 0) || !Number.isFinite(radius)) {
      if (this.radius) this.paint.clear();
      this.radius = 0;
      return;
    }
    // Other lights can mask a held-source change in the merged tile levels.
    if (
      this.grid === grid &&
      this.world === world &&
      this.revision === grid.revision &&
      this.cx === cx &&
      this.cy === cy &&
      this.radius === radius &&
      this.color === color
    )
      return;
    this.grid = grid;
    this.world = world;
    this.revision = grid.revision;
    this.cx = cx;
    this.cy = cy;
    this.radius = radius;
    this.color = color;
    this.paint.clear();

    const { widthTiles: w, heightTiles: h, tiles } = world;
    const size = grid.tileSize;
    const reach = Math.floor(radius / size);
    const right = Math.min(w - 1, cx + reach);
    const bottom = Math.min(h - 1, cy + reach);
    for (let y = Math.max(0, cy - reach); y <= bottom; y++) {
      for (let x = Math.max(0, cx - reach); x <= right; x++) {
        const tile = tiles[y * w + x];
        const wall = tile === TILE.wall;
        if (!wall && tile !== TILE.snow) continue;
        const distance = Math.hypot(x - cx, y - cy) * size;
        if (distance > radius || !grid.sourceVisible("held-torch", x, y))
          continue;
        for (const [dx, dy] of sides) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const other = tiles[ny * w + nx];
          if (wall) {
            if (other === TILE.wall || dx * (cx - x) + dy * (cy - y) <= 0)
              continue;
          } else if (
            other === TILE.snow ||
            other === TILE.tree ||
            other === TILE.wall
          )
            continue;
          this.edge(x, y, dx, dy, size, wall, radius);
        }
      }
    }
  }

  private edge(
    x: number,
    y: number,
    dx: number,
    dy: number,
    size: number,
    wall: boolean,
    radius: number,
  ) {
    // Clip even the ends of the one-pixel strip to the fuel circle.
    const half = size / 2;
    const normal =
      (dx ? x - this.cx : y - this.cy) * size + (dx || dy) * (half - 0.5);
    if (Math.abs(normal) >= radius) return;
    const chord = Math.sqrt(radius * radius - normal * normal);
    const center = ((dx ? this.cy : this.cx) + 0.5) * size;
    const start = (dx ? y : x) * size;
    const from = Math.max(start, Math.ceil(center - chord));
    const to = Math.min(start + size, Math.floor(center + chord));
    if (to <= from) return;
    const along = (from + to) / 2 - center;
    const falloff = 1 - Math.hypot(normal, along) / radius;
    const alpha = (wall ? 0.85 : 0.56) * falloff;
    const px = dx ? x * size + (dx > 0 ? size - 1 : 0) : from;
    const py = dy ? y * size + (dy > 0 ? size - 1 : 0) : from;
    this.paint.fillStyle(this.color, alpha);
    this.paint.fillRect(px, py, dx ? 1 : to - from, dy ? 1 : to - from);
  }

  destroy(): void {
    this.paint.destroy();
  }
}
