import type Phaser from "phaser";
import { RENDER_DEPTH } from "../../../../game/renderDepth";

const CLOUD_MS = 340;
const PARTICLES = 36;

function grain(x: number, y: number): number {
  const h = Math.imul(x + 81, 1597334677) ^ Math.imul(y + 47, 3812015801);
  return ((h ^ (h >>> 11)) & 255) / 255;
}

/** Bounded renderer fallback when Stage IV has no active simulated fluid. */
export class InkDissolveSmoke {
  private readonly pixels = new Float32Array(PARTICLES * 4);
  private readonly g: Phaser.GameObjects.Graphics;
  private cursor = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
  ) {
    this.g = scene.add.graphics().setDepth(RENDER_DEPTH.combatParticles);
  }

  emit(x: number, y: number): void {
    for (let i = 0; i < (this.reducedMotion ? 3 : 7); i++) {
      const at = this.cursor * 4;
      this.cursor = (this.cursor + 1) % PARTICLES;
      this.pixels[at] = x + 12 * (grain(i, Math.round(y)) - 0.5);
      this.pixels[at + 1] = y - 5 - i;
      this.pixels[at + 2] = 12 * (grain(i, Math.round(x)) - 0.5);
      this.pixels[at + 3] = CLOUD_MS;
    }
  }

  update(dtMs: number): void {
    this.g.clear();
    const p = this.pixels;
    for (let at = 0; at < p.length; at += 4) {
      if (p[at + 3] <= 0) continue;
      const life = Math.max(0, p[at + 3] - dtMs);
      p[at + 3] = life;
      const age = this.reducedMotion ? 0 : (CLOUD_MS - life) / 1000;
      this.g
        .fillStyle(0x2b2026, (0.63 * life) / CLOUD_MS)
        .fillRect(
          Math.round(p[at] + p[at + 2] * age),
          Math.round(p[at + 1] - 36 * age),
          at % 8 ? 1 : 2,
          1,
        );
    }
  }

  destroy(): void {
    this.g.destroy();
  }
}
