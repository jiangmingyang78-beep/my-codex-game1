import { distance2D } from "@/core/spatialHash";
type Point = { x: number; y: number };

/** Reused local cell populations and exact centroids from the beginning of the AI pass. */
export class CrowdSeparation {
  private readonly count = new Uint16Array(32 * 32);
  private readonly sumX = new Float64Array(32 * 32);
  private readonly sumY = new Float64Array(32 * 32);
  clear() {
    this.count.fill(0);
    this.sumX.fill(0);
    this.sumY.fill(0);
  }
  add(actor: Point, cx: number, cy: number, size: number) {
    const x = Math.floor(actor.x / size) - cx + 16;
    const y = Math.floor(actor.y / size) - cy + 16;
    if (x < 0 || x >= 32 || y < 0 || y >= 32) return;
    const i = y * 32 + x;
    this.count[i]++;
    this.sumX[i] += actor.x;
    this.sumY[i] += actor.y;
  }
  separate(
    actor: Point & { id?: string | number },
    out: Point,
    step: number,
    cx: number,
    cy: number,
    size: number,
    solid: (x: number, y: number) => boolean,
  ) {
    const x = Math.floor(actor.x / size) - cx + 16;
    const y = Math.floor(actor.y / size) - cy + 16;
    const reach = size * 0.85;
    let sx = 0;
    let sy = 0;
    for (let row = Math.max(0, y - 1); row <= Math.min(31, y + 1); row++)
      for (let col = Math.max(0, x - 1); col <= Math.min(31, x + 1); col++) {
        const i = row * 32 + col;
        const n = this.count[i];
        if (!n) continue;
        const dx = actor.x - this.sumX[i] / n;
        const dy = actor.y - this.sumY[i] / n;
        if (Math.abs(dx) >= reach || Math.abs(dy) >= reach) continue;
        const d = distance2D(dx, dy);
        if (d < 0.01 && n > 1 && actor.id !== undefined) {
          // Coincident centres need a stable tie break before separation has a direction.
          const id = String(actor.id);
          let hash = 0;
          for (let k = 0; k < id.length; k++)
            hash = (Math.imul(hash, 31) + id.charCodeAt(k)) | 0;
          const angle = hash * 2.399963229728653;
          sx += Math.cos(angle);
          sy += Math.sin(angle);
        }
        if (d > 0.01 && d < reach) {
          const w = (1 - d / reach) / d;
          sx += dx * w;
          sy += dy * w;
        }
      }
    if (!sx && !sy) return;
    const scale = (step * 0.28) / Math.max(1, distance2D(sx, sy));
    // Limit lateral drift in single-tile passages before collision sliding.
    const nx = actor.x + out.x + sx * scale;
    const ny = actor.y + out.y + sy * scale;
    const radius = size * 0.375;
    if (
      sx &&
      !solid(
        Math.floor((nx + Math.sign(sx) * radius) / size),
        Math.floor(actor.y / size),
      )
    )
      out.x += sx * scale;
    if (
      sy &&
      !solid(
        Math.floor(actor.x / size),
        Math.floor((ny + Math.sign(sy) * radius) / size),
      )
    )
      out.y += sy * scale;
  }
}
