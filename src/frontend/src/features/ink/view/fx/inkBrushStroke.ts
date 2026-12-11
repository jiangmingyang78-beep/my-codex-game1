import type Phaser from "phaser";

const SEGMENTS = 24;
const STRIDE = 5;
const INK = 0x393032;
const BLACK = 0x151116;
const CINNABAR = 0xed3029;
const PAPER = 0xf6efe1;

/** u is normalized arc length from the loaded heel to the dry tip. */
export function brushWidthAt(u: number): number {
  if (u < 0.15) return 1.12 + 0.38 * Math.sin((Math.PI * u) / 0.15);
  if (u < 0.75) return 1.12 - (u - 0.15) * 0.65;
  return 0.05 + 0.68 * ((1 - u) * 4) ** 1.45;
}

function grain(a: number, b: number): number {
  return (
    ((Math.imul(a + 17, 1103515245) ^ Math.imul(b + 31, 1028477387)) >>> 17) &
    255
  );
}

/** Samples a centerline into one reusable point/normal/width buffer. */
export class InkBrushStroke {
  private readonly points = new Float32Array((SEGMENTS + 1) * STRIDE);

  arc(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    radius: number,
    angle: number,
    halfArc: number,
    progress: number,
    speed: number,
    turn: number,
    reducedMotion: boolean,
  ): void {
    const count = reducedMotion
      ? SEGMENTS
      : Math.min(SEGMENTS, 6 + Math.floor(progress * 32));
    const width = Math.max(1.2, Math.min(4.8, radius * 0.19));
    for (let i = 0; i <= count; i++) {
      const u = i / SEGMENTS;
      const theta = angle + (2 * u - 1) * halfArc;
      const nx = Math.cos(theta);
      const ny = Math.sin(theta);
      const r = radius - width * 0.45 + Math.sin(u * Math.PI) * (turn * 0.7);
      this.point(i, x + r * nx, y + r * ny, nx, ny, width);
    }
    this.paint(g, count, 1 - progress * 0.92, speed, turn);
  }

  sweep(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    dx: number,
    dy: number,
    alpha: number,
    width: number,
    speed: number,
    turn: number,
  ): void {
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    const bend = turn * Math.min(6, length * 0.2);
    for (let i = 0; i <= SEGMENTS; i++) {
      const u = i / SEGMENTS;
      const bow = 4 * u * (1 - u) * bend;
      const slope = (4 * (1 - 2 * u) * bend) / length;
      const norm = Math.hypot(1, slope);
      this.point(
        i,
        x + u * dx + bow * nx,
        y + u * dy + bow * ny,
        (nx - (slope * dx) / length) / norm,
        (ny - (slope * dy) / length) / norm,
        width,
      );
    }
    this.paint(g, SEGMENTS, alpha, speed, turn);
  }

  private point(
    i: number,
    x: number,
    y: number,
    nx: number,
    ny: number,
    width: number,
  ): void {
    const at = i * STRIDE;
    const u = i / SEGMENTS;
    this.points[at] = x;
    this.points[at + 1] = y;
    this.points[at + 2] = nx;
    this.points[at + 3] = ny;
    this.points[at + 4] = brushWidthAt(u) * width;
  }

  private paint(
    g: Phaser.GameObjects.Graphics,
    count: number,
    alpha: number,
    speed: number,
    turn: number,
  ): void {
    const bias = Math.max(-0.48, Math.min(0.48, 0.37 * turn + speed * 0.0008));
    const points = this.points;
    // Alternate the exposed and loaded edge bristles at each sample.
    g.fillStyle(INK, alpha * 0.92);
    for (let i = 0; i < count; i++) {
      const edge = (grain(i, 1) - 112) / 300;
      const next = (grain(i + 1, 1) - 112) / 300;
      this.ribbon(g, i, -0.6 - edge, 0.6 + edge, -0.6 - next, 0.6 + next);
    }
    g.fillStyle(BLACK, alpha);
    for (let i = 0; i < count; i++) {
      if (i >= 18 && grain(i, 2) < 104) continue;
      this.ribbon(g, i, bias - 0.28, bias + 0.28, bias - 0.28, bias + 0.28);
    }
    // A loaded heel bleeds on contact. The dry tip leaves broken paper-white fibers.
    for (let i = 0; i < 4; i++) {
      const at = i * STRIDE;
      const width = points[at + 4];
      const x = Math.round(
        points[at] + points[at + 2] * width * (i % 2 ? -0.46 : 0.55),
      );
      const y = Math.round(
        points[at + 1] + points[at + 3] * width * (i % 2 ? -0.46 : 0.55),
      );
      g.fillRect(x, y, i === 1 ? 2 : 1, i === 1 ? 2 : 1);
    }
    g.fillStyle(PAPER, alpha * 0.96);
    for (let i = 18; i < count; i++) {
      if (grain(i, 3) > 89) this.ribbon(g, i, -0.53, -0.34, -0.53, -0.34);
      if (grain(i, 4) > 120) this.ribbon(g, i, 0.29, 0.5, 0.29, 0.5);
    }
    g.fillStyle(CINNABAR, alpha * 0.96);
    for (let i = 2; i < count; i++) {
      if (i >= 18 && grain(i, 5) < 118) continue;
      const a = Math.min(0.36, 0.32 / points[i * STRIDE + 4]);
      const b = Math.min(0.36, 0.32 / points[(i + 1) * STRIDE + 4]);
      this.ribbon(g, i, bias - a, bias + a, bias - b, bias + b);
    }
  }

  private ribbon(
    g: Phaser.GameObjects.Graphics,
    index: number,
    left: number,
    right: number,
    nextLeft: number,
    nextRight: number,
  ): void {
    const p = this.points;
    const a = index * STRIDE;
    const b = a + STRIDE;
    const ax = p[a + 2] * p[a + 4];
    const ay = p[a + 3] * p[a + 4];
    const bx = p[b + 2] * p[b + 4];
    const by = p[b + 3] * p[b + 4];
    const x1 = p[a] + ax * left;
    const y1 = p[a + 1] + ay * left;
    const x2 = p[a] + ax * right;
    const y2 = p[a + 1] + ay * right;
    const x3 = p[b] + bx * nextLeft;
    const y3 = p[b + 1] + by * nextLeft;
    g.fillTriangle(x1, y1, x2, y2, x3, y3);
    g.fillTriangle(
      x2,
      y2,
      p[b] + bx * nextRight,
      p[b + 1] + by * nextRight,
      x3,
      y3,
    );
  }
}

/** Screen-space bristles for the shared mouse/touch drawing surface. */
export function drawInkStroke(
  context: CanvasRenderingContext2D,
  points: readonly { x: number; y: number; time?: number }[],
  highlight: string | undefined,
): void {
  context.lineCap = "round";
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const speed =
      Math.hypot(b.x - a.x, b.y - a.y) /
      Math.max(1, (b.time ?? 0) - (a.time ?? 0));
    const width =
      (7 - Math.min(4, speed * 1.65)) *
      Math.max(0.36, brushWidthAt(i / (points.length + 6)));
    const line = (color: string, weight: number, offset = 0) => {
      context.strokeStyle = color;
      context.lineWidth = weight;
      context.beginPath();
      context.moveTo(a.x, a.y + offset);
      context.lineTo(b.x, b.y + offset);
      context.stroke();
    };
    line("#151116", width);
    if (grain(i, 4) > 90)
      line("#f6efe1", Math.max(0.7, width * 0.18), width * 0.28);
    if (highlight && grain(i, 2) > 115) line(highlight, 1, -width * 0.45);
  }
}
