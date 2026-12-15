import type { RunState } from "@/core/types";
import { getRiposteState } from "@/systems/combat/riposte";
import type Phaser from "phaser";
import { InkBrushStroke } from "../../features/ink/view/fx/inkBrushStroke";

const GOLD_CORE = 0xfffbe6;
const GOLD_OUTER = 0xffc83d;

export class RiposteMotionVfx {
  private readonly aura: Phaser.GameObjects.Graphics;
  private readonly thrust: Phaser.GameObjects.Graphics;
  private readonly brush = new InkBrushStroke();

  constructor(
    scene: Phaser.Scene,
    depth: number,
    private readonly reducedMotion: boolean,
  ) {
    this.aura = scene.add.graphics().setDepth(depth);
    this.thrust = scene.add.graphics().setDepth(depth);
  }

  /** Draws orbiting warm-gold sparks (or static gold ring in reducedMotion) while riposte is armed. */
  drawAura(state: RunState, timeSec: number): void {
    const { armedSec } = getRiposteState(state);
    const g = this.aura;
    if (armedSec <= 0) {
      if (g.commandBuffer.length) g.clear();
      return;
    }
    g.clear();
    const cx = Math.round(state.hero.x);
    const cy = Math.round(state.hero.y - 4);
    const fade = Math.min(1, armedSec / 0.25);

    if (this.reducedMotion) {
      g.lineStyle(1, GOLD_OUTER, 0.85 * fade);
      g.strokeCircle(cx, cy, 11);
      return;
    }

    const baseAngle = timeSec * 5.2;
    for (let i = 0; i < 2; i++) {
      const angle = baseAngle + i * Math.PI;
      const px = Math.round(cx + Math.cos(angle) * 11);
      const py = Math.round(cy + Math.sin(angle) * 9);
      const tailAngle = angle - 0.35;
      const tx = Math.round(cx + Math.cos(tailAngle) * 11);
      const ty = Math.round(cy + Math.sin(tailAngle) * 9);

      g.fillStyle(0xff9b3d, 0.45 * fade).fillRect(tx - 1, ty - 1, 2, 2);
      g.fillStyle(GOLD_OUTER, 0.65 * fade).fillRect(px - 2, py - 2, 4, 4);
      g.fillStyle(GOLD_CORE, fade).fillRect(px - 1, py - 1, 2, 2);
    }
  }

  drawThrust(
    x: number,
    y: number,
    ux: number,
    uy: number,
    range: number,
    progress: number,
    ink: boolean,
  ): void {
    const g = this.thrust.clear();
    if (progress >= 1) return;

    const alpha = 1 - progress;
    const nx = -uy;
    const ny = ux;
    const sx = x - ux * 6;
    const sy = y - uy * 6;
    const ex = x + ux * range;
    const ey = y + uy * range;
    const outerW = Math.max(1.5, 3.5 * (1 - progress * 0.55));
    const coreW = Math.max(0.8, 1.6 * (1 - progress * 0.4));

    if (ink) {
      this.brush.sweep(
        g,
        sx,
        sy - 4,
        ex - sx,
        ey - sy,
        alpha,
        outerW * 2,
        360,
        0,
      );
      return;
    }
    g.fillStyle(GOLD_OUTER, alpha * 0.75).fillTriangle(
      sx + nx * outerW,
      sy + ny * outerW,
      ex,
      ey,
      sx - nx * outerW,
      sy - ny * outerW,
    );
    g.fillStyle(GOLD_CORE, alpha).fillTriangle(
      sx + nx * coreW,
      sy + ny * coreW,
      ex,
      ey,
      sx - nx * coreW,
      sy - ny * coreW,
    );
    if (progress < 0.5) {
      const flare = 5 * (1 - progress * 2);
      g.lineStyle(1, GOLD_CORE, alpha).lineBetween(
        Math.round(x - nx * flare),
        Math.round(y - ny * flare),
        Math.round(x + nx * flare),
        Math.round(y + ny * flare),
      );
    }
  }

  destroy(): void {
    this.aura.destroy();
    this.thrust.destroy();
  }
}
