import type { RunState, Systems } from "@/core/types";
import { particleBudget } from "@/core/vfxBridge";
import { forEachFireSource } from "@/systems/campCircle";
import type Phaser from "phaser";
import type { FlamePalette } from "./atmospherePresets";

const EMBER_CAPACITY = 24;
const EMBER_MAX_LIFE = 1.5;
function createEmber() {
  return { x: 0, y: 0, sway: 0, rise: 0, age: 0, life: 0 };
}

export class TorchEmbers {
  private readonly particles: ReturnType<typeof createEmber>[];
  private readonly sources: { x: number; y: number; radius: number }[] = [];
  private sourceCount = 0;
  private emberSource = 0;
  private emberCredit = 1;

  constructor(
    private readonly graphics: Phaser.GameObjects.Graphics,
    private readonly reducedMotion: boolean,
  ) {
    this.particles = Array.from(
      { length: reducedMotion ? EMBER_CAPACITY / 2 : EMBER_CAPACITY },
      createEmber,
    );
  }

  reset(): void {
    this.emberSource = 0;
    this.emberCredit = 1;
    for (const ember of this.particles) ember.life = 0;
  }

  destroy(): void {
    this.graphics.destroy();
  }

  private readonly recordFire = (
    x: number,
    y: number,
    radius: number,
  ): void => {
    if (!(radius > 0)) return;
    const index = this.sourceCount++;
    const source = this.sources[index];
    if (source) {
      source.x = x;
      source.y = y;
      source.radius = radius;
    } else {
      this.sources[index] = { x, y, radius };
    }
  };

  sync(state: RunState, sys: Systems, dt: number, palette: FlamePalette): void {
    this.sourceCount = 0;
    forEachFireSource(state, sys, this.recordFire);
    const normal = Math.min(
      EMBER_CAPACITY,
      Math.floor(particleBudget(sys.data, false)),
    );
    const budget = Math.max(
      0,
      this.reducedMotion
        ? Math.min(
            Math.floor(normal / 2),
            Math.floor(particleBudget(sys.data, true)),
          )
        : normal,
    );
    this.graphics.clear();
    const rate = Math.min(this.sourceCount * 4, budget / EMBER_MAX_LIFE);
    this.emberCredit = Math.min(budget, this.emberCredit + dt * rate);
    for (let i = 0; i < this.particles.length; i++) {
      const ember = this.particles[i];
      if (i >= budget) {
        ember.life = 0;
        continue;
      }
      ember.age += dt;
      if (ember.age >= ember.life) {
        if (this.emberCredit < 1 || this.sourceCount === 0) continue;
        this.emberCredit -= 1;
        const source = this.sources[this.emberSource % this.sourceCount];
        this.emberSource = (this.emberSource + 1) % this.sourceCount;
        ember.x = source.x + Math.random() * 8 - 4;
        ember.y = source.y - 4 - Math.random() * 5;
        ember.sway = Math.random() * Math.PI * 2;
        ember.rise = 8 + Math.random() * 8;
        ember.age = 0;
        ember.life = 0.9 + Math.random() * (EMBER_MAX_LIFE - 0.9);
      }
      const progress = ember.age / ember.life;
      const sway = this.reducedMotion
        ? 0
        : 2 * Math.sin(ember.sway + ember.age * 3);
      const color =
        progress < 0.2
          ? palette.core
          : progress < 0.55
            ? palette.mid
            : palette.ember;
      this.graphics
        .fillStyle(color, 0.8 * (1 - progress))
        .fillRect(
          Math.round(ember.x + sway),
          Math.round(ember.y - ember.rise * ember.age),
          2,
          2,
        );
    }
  }
}
