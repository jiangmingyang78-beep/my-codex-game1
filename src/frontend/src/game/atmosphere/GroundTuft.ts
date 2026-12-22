import type { WaterPixelQuery } from "./SnowFootprintLayer";

export interface GrassPaint {
  clear(): void;
  fillStyle(color: number, alpha: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  destroy(): void;
}

// Phaser 3.90: fillStyle appends 3 numbers, fillRect appends 5.
// Two styles and 15 pixels per cell, even at maximum lean.
export const BATCH_CELLS = 24;
const blades = [
  [-3, 4],
  [-1, 6],
  [3, 5],
] as const;
const CONTACT = 26;
const pixels = 15;
const tips = [3, 9, 14];

export class GroundTuft {
  private from = 0;
  private to = 0;
  private offset = Number.NaN;
  private lastTick = -1;
  private hidden = false;
  private mask = 0;
  private readonly xs = new Int32Array(pixels);
  private readonly ys = new Int32Array(pixels);

  constructor(
    readonly x: number,
    readonly y: number,
    private readonly lean: number,
  ) {}

  get moving(): boolean {
    return this.from !== this.to;
  }

  sample(
    tick: number,
    heroX: number,
    heroY: number,
    still: boolean,
    covered: (cell: GroundTuft) => boolean,
  ): void {
    if (this.lastTick === tick) return;
    const steps = this.lastTick < 0 ? 1 : tick - this.lastTick;
    this.lastTick = tick;
    this.hidden = covered(this);
    if (still || this.hidden) {
      this.from = this.to = 0;
      return;
    }
    const dx = this.x - heroX;
    const dy = this.y - heroY;
    const distance =
      Math.abs(dx) >= CONTACT || Math.abs(dy) >= CONTACT
        ? CONTACT
        : Math.hypot(dx, dy);
    const target =
      (Math.sign(dx) || 1) * 4 * Math.max(0, 1 - distance / CONTACT);
    // Collapse missed 50 ms steps without replaying terrain queries.
    this.from =
      steps > 1 ? target + (this.to - target) * 0.45 ** (steps - 1) : this.to;
    const delta = target - this.from;
    this.to = Math.abs(delta) < 0.1 ? target : this.from + delta * 0.55;
  }

  private shape(offset: number): void {
    let i = 0;
    for (const [base, height] of blades) {
      for (let row = 0; row < height; row++, i++) {
        this.xs[i] =
          this.x + base + Math.round(((this.lean + offset) * row) / height);
        this.ys[i] =
          this.y - row + Math.round((Math.abs(offset) * row) / (2 * height));
      }
    }
  }

  // Sub-frame motion only changes the cached pixels when a blade crosses a pixel.
  update(t: number, water: WaterPixelQuery, tick: boolean): boolean {
    const offset = Math.round(this.from + (this.to - this.from) * t);
    if (!tick && offset === this.offset) return false;
    if (offset !== this.offset) this.shape(offset);
    let mask = 0;
    if (!this.hidden && !water(this.x, this.y)) {
      for (let i = 0; i < pixels; i++)
        if (!water(this.xs[i], this.ys[i])) mask |= 1 << i;
    }
    const dirty = mask !== this.mask || (mask !== 0 && this.offset !== offset);
    this.offset = offset;
    this.mask = mask;
    return dirty;
  }

  draw(g: GrassPaint): void {
    if (!this.mask) return;
    g.fillStyle(0x7d98a4, 0.88);
    for (let i = 0; i < pixels; i++) {
      if (i === 3 || i === 9 || i === 14) continue;
      if (this.mask & (1 << i)) g.fillRect(this.xs[i], this.ys[i], 1, 1);
    }
    g.fillStyle(0xc4d3df, 0.95);
    for (const i of tips)
      if (this.mask & (1 << i)) g.fillRect(this.xs[i], this.ys[i], 1, 1);
  }
}

/** A batch owns exactly one Graphics. Never splice Phaser command buffers. */
export class GroundBatch {
  private dirty = true;
  private moving = false;

  constructor(
    private readonly paint: GrassPaint,
    private cells: GroundTuft[],
  ) {
    if (cells.length > BATCH_CELLS)
      throw new RangeError("Grass batch overflow");
  }

  bind(cells: GroundTuft[]): void {
    if (cells.length > BATCH_CELLS)
      throw new RangeError("Grass batch overflow");
    if (
      cells.length === this.cells.length &&
      cells.every((c, i) => this.cells[i] === c)
    )
      return;
    this.cells = cells;
    this.dirty = true;
  }

  sync(
    tick: number | undefined,
    t: number,
    heroX: number,
    heroY: number,
    still: boolean,
    water: WaterPixelQuery,
    covered: (cell: GroundTuft) => boolean,
  ): void {
    if (tick === undefined && !this.moving) return;
    this.moving = false;
    for (const cell of this.cells) {
      if (tick !== undefined) cell.sample(tick, heroX, heroY, still, covered);
      if (cell.moving) this.moving = true;
      if (
        (tick !== undefined || cell.moving) &&
        cell.update(t, water, tick !== undefined)
      )
        this.dirty = true;
    }
    if (!this.dirty) return;
    this.paint.clear();
    for (const cell of this.cells) cell.draw(this.paint);
    this.dirty = false;
  }

  destroy(): void {
    this.paint.destroy();
  }
}
