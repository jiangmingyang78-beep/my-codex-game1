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
    overlay: { brush(progress: number): void } | undefined,
    flush: () => void,
  ): void {
    if (!this.active) return;
    this.remaining = Math.max(0, this.remaining - sec);
    const progress = 1 - this.remaining / 0.28;
    if (this.flushPending && progress >= 0.45) {
      this.flushPending = false;
      flush();
    }
    overlay?.brush(progress);
  }
}

export const INK_GESTURE_FX_SEC = 0.66;

type GestureMark = NonNullable<
  ReturnType<typeof import("@/core/vfxBridge").inkGestureVisual>
>;
type BrushLine = (
  x: number,
  y: number,
  endX: number,
  endY: number,
  color: number,
  width: number,
  alpha: number,
) => void;

export function drawInkGestureMark(
  mark: GestureMark,
  progress: number,
  line: BrushLine,
): void {
  if (progress >= 1) return;
  const { x, y, endX, endY, radius } = mark;
  const alpha = 1 - progress;
  if (mark.gesture === "slash") {
    const dx = endX - x;
    const dy = endY - y;
    const length = Math.hypot(dx, dy) || 1;
    line(x, y, endX, endY, 0x1a1418, 9 * alpha + 1, alpha);
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const end = Math.min(1, t + ((i % 3) + 1) * 0.053);
      const drift = Math.sin(i * 18.2) * (1 + progress * 7);
      const ox = (-dy / length) * drift;
      const oy = (dx / length) * drift;
      line(
        x + dx * t + ox,
        y + dy * t + oy,
        x + dx * end + ox,
        y + dy * end + oy,
        0xf8edd3,
        1.6,
        alpha,
      );
    }
    return;
  }
  if (mark.gesture === "circle") {
    const r = radius * (0.3 + progress * 0.85);
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      const b = a + Math.PI * (i % 4 === 0 ? 0.042 : 0.0625);
      line(
        x + r * Math.cos(a),
        y + r * Math.sin(a),
        x + r * Math.cos(b),
        y + r * Math.sin(b),
        i < 16 ? 0xf1e7cc : 0x302027,
        i % 4 === 0 ? 3 : 2,
        alpha,
      );
    }
    line(x, y, x + r * 0.7, y - r * 0.65, 0xe6b19a, 1.5, alpha);
    return;
  }
  const r = Math.max(6, radius * (0.7 + 0.3 * (1 - alpha ** 4)));
  for (let i = 0; i < 2; i++) {
    const size = i === 0 ? r : r * 0.75;
    line(x - size, y - size, x + size, y - size, 0xeb5343, 2, alpha);
    line(x + size, y - size, x + size, y + size, 0xeb5343, 2, alpha);
    line(x + size, y + size, x - size, y + size, 0xeb5343, 2, alpha);
    line(x - size, y + size, x - size, y - size, 0xeb5343, 2, alpha);
  }
  line(
    x - r * 0.46,
    y - r * 0.22,
    x + r * 0.46,
    y - r * 0.22,
    0xf07b62,
    2,
    alpha,
  );
  line(x, y - r * 0.48, x, y + r * 0.48, 0xf07b62, 2, alpha);
}

export function drawCanvasInkGesture(
  ctx: CanvasRenderingContext2D,
  mark: GestureMark,
  progress: number,
): void {
  ctx.save();
  drawInkGestureMark(
    mark,
    progress,
    (x, y, endX, endY, color, width, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = `#${color.toString(16).padStart(6, "0")}`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    },
  );
  ctx.restore();
}
