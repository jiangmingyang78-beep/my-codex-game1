import type Phaser from "phaser";

export function drawInkBrushSweep(
  graphics: Phaser.GameObjects.Graphics,
  w: number,
  h: number,
): void {
  // Overlapping tapered bristles leave narrow paper gaps between ink streaks.
  for (let i = 0; i < 72; i++) {
    const row = i / 71;
    const y = row * h;
    const x = (row - 0.5) * w * 0.18;
    const grain = Math.sin(i * 17.13);
    const reach = w * (0.12 + 0.08 * Math.sin(row * Math.PI) + grain * 0.035);
    const thickness = (h / 71) * (0.65 + grain * 0.28);
    graphics.fillStyle(0x111318, 0.74 + grain * 0.19);
    graphics.beginPath();
    graphics.moveTo(x - reach, y + thickness);
    graphics.lineTo(x - reach * 0.18, y - thickness);
    graphics.lineTo(x + reach, y - h * 0.015);
    graphics.lineTo(x + reach * 0.15, y + thickness);
    graphics.closePath();
    graphics.fillPath();
  }
}

export class InkBrushSweep {
  private remaining = 0;
  private flushPending = false;

  get active(): boolean {
    return this.remaining > 0;
  }

  start(): void {
    this.remaining = 0.28;
    this.flushPending = true;
  }

  update(
    sec: number,
    overlay: { brush(progress: number): void },
    flush: () => void,
  ): void {
    if (!this.active) return;
    this.remaining = Math.max(0, this.remaining - sec);
    const progress = 1 - this.remaining / 0.28;
    if (this.flushPending && progress >= 0.45) {
      this.flushPending = false;
      flush();
    }
    overlay.brush(progress);
  }
}
