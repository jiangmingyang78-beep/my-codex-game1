import type { RunState } from "@/core/types";
import type { InkStage } from "@/features/ink/sim/inkAbilityConfig";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../../../../game/renderDepth";

interface InkParticle {
  dot: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  mode: "absorb" | "drop";
  targetX: number;
  targetY: number;
}

const POOL_SIZE = 28;
const ABSORB_PALETTE = [0x4ea854, 0x3b8fd4, 0xe04832, 0xd8a836];

export class InkParticles {
  private readonly pool: InkParticle[] = [];
  private living = 0;
  private dropSpawnClock = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
  ) {
    if (reducedMotion) return;
    for (let i = 0; i < POOL_SIZE; i++) {
      const dot = scene.add
        .circle(-9999, -9999, 2, 0x121418, 0)
        .setDepth(RENDER_DEPTH.ambientParticles)
        .setVisible(false);
      this.pool.push({
        dot,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.4,
        mode: "drop",
        targetX: 0,
        targetY: 0,
      });
    }
  }

  absorb(hx: number, hy: number, stage: InkStage): void {
    if (this.reducedMotion) return;
    const color =
      ABSORB_PALETTE[Math.max(0, stage - 1) % ABSORB_PALETTE.length];
    const count = Math.min(10, this.pool.length - this.living);
    for (let spawned = 0; spawned < count; spawned++) {
      const p = this.pool[this.living++];
      p.dot.setVisible(true).setAlpha(1);
      const angle = (spawned / 10) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 48 + Math.random() * 44;
      p.dot.setPosition(
        hx + Math.cos(angle) * dist,
        hy + Math.sin(angle) * dist,
      );
      p.dot.setFillStyle(color, 0.9);
      p.dot.setRadius(2);
      p.targetX = hx;
      p.targetY = hy;
      p.mode = "absorb";
      p.maxLife = 0.36;
      p.life = p.maxLife;
    }
  }

  update(state: RunState, stage: InkStage, sec: number): void {
    if (stage === 4 && !this.reducedMotion) {
      this.dropSpawnClock += sec;
      if (this.dropSpawnClock >= 0.14) {
        this.dropSpawnClock = 0;
        if (this.living < this.pool.length) {
          const p = this.pool[this.living++];
          p.dot.setVisible(true).setAlpha(1);
          p.dot.setPosition(
            state.hero.x + (Math.random() - 0.5) * 180,
            state.hero.y - 70 + (Math.random() - 0.5) * 80,
          );
          p.dot.setFillStyle(0x111418, 0.72);
          p.dot.setRadius(1.5);
          p.vx = (Math.random() - 0.5) * 10;
          p.vy = 28 + Math.random() * 24;
          p.mode = "drop";
          p.maxLife = 0.65;
          p.life = p.maxLife;
        }
      }
    }
    // Live slots form a prefix; backwards iteration permits swap removal.
    for (let i = this.living - 1; i >= 0; i--) {
      const p = this.pool[i];
      p.life = Math.max(0, p.life - sec);
      if (!p.life) {
        p.dot.setVisible(false);
        this.pool[i] = this.pool[--this.living];
        this.pool[this.living] = p;
        continue;
      }
      const ratio = p.life / p.maxLife;
      if (p.mode === "absorb") {
        p.dot.x += (p.targetX - p.dot.x) * Math.min(1, sec * 9);
        p.dot.y += (p.targetY - p.dot.y) * Math.min(1, sec * 9);
        p.dot.setAlpha(ratio * 0.9);
      } else {
        p.dot.x += p.vx * sec;
        p.dot.y += p.vy * sec;
        p.dot.setAlpha(ratio * 0.65);
      }
    }
  }

  destroy(): void {
    for (const particle of this.pool) particle.dot.destroy();
  }
}
