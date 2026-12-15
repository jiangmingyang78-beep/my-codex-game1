import type { TorchStanceKey } from "@/systems/world/torchStance";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";

const EXPAND_SEC = 0.08;
const HOLD_SEC = 0.05;
const FADE_SEC = 0.17;
const HOLD_END = EXPAND_SEC + HOLD_SEC;
const END = HOLD_END + FADE_SEC;
const PALETTES = {
  flare: { color: 0xffb26b, reach: 23, alpha: 0.58 },
  dim: { color: 0xa8c5d5, reach: 15, alpha: 0.42 },
} as const;

export class TorchStancePulse {
  private readonly ring: Phaser.GameObjects.Graphics;
  private stance: TorchStanceKey = "flare";
  private age = END;
  private drawnRadius = -1;
  private drawnOpacity = -1;
  private drawnColor = -1;

  constructor(
    scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
  ) {
    this.ring = scene.add
      .graphics()
      .setDepth(RENDER_DEPTH.torchStancePulse)
      .setVisible(false);
  }

  start(stance: TorchStanceKey, x: number, y: number): void {
    this.stance = stance;
    this.ring.setPosition(x, y + 3).setVisible(true);
    this.age = 0;
  }

  update(sec: number): void {
    if (this.age >= END) return;
    this.age += sec;
    if (this.age >= END) {
      this.ring.clear().setVisible(false);
      this.drawnRadius = -1;
      return;
    }
    const { reach, color, alpha } = PALETTES[this.stance];
    const expand = 1 - (1 - Math.min(1, this.age / EXPAND_SEC)) ** 3;
    const fade = Math.max(0, (this.age - HOLD_END) / FADE_SEC);
    const radius = this.reducedMotion ? 11 : 7 + (reach - 7) * expand;
    const opacity = alpha * (1 - fade * fade) * (this.reducedMotion ? 0.6 : 1);
    if (
      radius === this.drawnRadius &&
      opacity === this.drawnOpacity &&
      color === this.drawnColor
    )
      return;
    this.drawnRadius = radius;
    this.drawnOpacity = opacity;
    this.drawnColor = color;
    this.ring
      .clear()
      .lineStyle(1.4, color, opacity)
      .strokeEllipse(0, 0, radius * 2, radius);
  }

  destroy(): void {
    this.ring.destroy();
  }
}
