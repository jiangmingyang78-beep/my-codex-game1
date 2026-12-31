import type { Enemy } from "./types";

const CELL = 64;

/** Spatial hash over the live enemies. */
export class Grid {
  private readonly cols: number;
  private readonly rows: number;
  private readonly cells: Enemy[][];
  /** Only these cells need emptying on the next build. */
  private readonly used: Enemy[][] = [];
  /** Largest enemy radius in the grid, so queries can reach its edge. */
  maxSize = 0;

  constructor(width: number, height: number) {
    this.cols = Math.ceil(width / CELL);
    this.rows = Math.ceil(height / CELL);
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
  }

  private column(x: number): number {
    return Math.min(this.cols - 1, Math.max(0, Math.floor(x / CELL)));
  }

  private row(y: number): number {
    return Math.min(this.rows - 1, Math.max(0, Math.floor(y / CELL)));
  }

  build(enemies: readonly Enemy[]): void {
    for (const cell of this.used) cell.length = 0;
    this.used.length = 0;
    this.maxSize = 0;
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      const cell = this.cells[this.row(enemy.y) * this.cols + this.column(enemy.x)];
      if (cell.length === 0) this.used.push(cell);
      cell.push(enemy);
      if (enemy.size > this.maxSize) this.maxSize = enemy.size;
    }
  }

  /** Live enemies whose body reaches the circle. */
  touching(x: number, y: number, radius: number): Enemy[] {
    const found: Enemy[] = [];
    const reach = radius + this.maxSize;
    for (let row = this.row(y - reach); row <= this.row(y + reach); row++) {
      for (let col = this.column(x - reach); col <= this.column(x + reach); col++) {
        for (const enemy of this.cells[row * this.cols + col]) {
          const r = radius + enemy.size;
          const dx = enemy.x - x;
          const dy = enemy.y - y;
          if (!enemy.dead && dx * dx + dy * dy <= r * r) found.push(enemy);
        }
      }
    }
    return found;
  }
}
