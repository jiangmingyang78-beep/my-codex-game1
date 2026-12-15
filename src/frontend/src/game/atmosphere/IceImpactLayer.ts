import iceImpactSheet from "@/assets/vfx/ice-impact.png";
import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";

const TEXTURE = "ice-impact";
const SIZE = 16;
const FRAME_SEC = 0.046;
const FRAMES = 4;
const CAPACITY = 16;

type Impact = { image: Phaser.GameObjects.Image; age: number; frame: number };

export function preloadIceImpact(scene: Phaser.Scene): void {
  if (!scene.textures.exists(TEXTURE)) {
    scene.load.spritesheet(TEXTURE, iceImpactSheet, {
      frameWidth: SIZE,
      frameHeight: SIZE,
    });
  }
}

export class IceImpactLayer {
  private readonly free: Impact[];
  private readonly active = new Set<Impact>();

  constructor(
    scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
  ) {
    this.free = Array.from({ length: CAPACITY }, () => ({
      image: scene.add
        .image(0, 0, TEXTURE, 0)
        .setDepth(RENDER_DEPTH.iceImpact)
        .setVisible(false),
      age: 0,
      frame: 0,
    }));
  }

  emit(events: readonly GameEvent[]): void {
    for (const { type, x, y } of events) {
      if (type !== EVT.iceImpact || x === null || y === null) continue;
      if (this.free.length === 0) {
        const oldest = this.active.values().next().value;
        if (oldest) this.release(oldest);
      }
      const impact = this.free.pop()!;
      impact.age = 0;
      impact.frame = this.reducedMotion ? 1 : 0;
      impact.image
        .setPosition(Math.round(x), Math.round(y) - 7)
        .setFrame(impact.frame)
        .setAlpha(this.reducedMotion ? 0.74 : 1)
        .setVisible(true);
      this.active.add(impact);
    }
  }

  update(dt: number): void {
    const lifetime = this.reducedMotion ? 0.15 : FRAMES * FRAME_SEC;
    for (const impact of this.active) {
      if (impact.age >= lifetime) {
        this.release(impact);
      } else if (!this.reducedMotion) {
        const frame = Math.floor(impact.age / FRAME_SEC);
        if (impact.frame !== frame) {
          impact.frame = frame;
          impact.image.setFrame(frame);
        }
      }
      impact.age += dt;
    }
  }

  clear(): void {
    for (const impact of this.active) this.release(impact);
  }

  destroy(): void {
    this.clear();
    for (const { image } of this.free) image.destroy();
    this.free.length = 0;
  }

  private release(impact: Impact): void {
    this.active.delete(impact);
    impact.image.setVisible(false);
    this.free.push(impact);
  }
}
