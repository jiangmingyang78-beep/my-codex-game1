import type { inkCombatVfx } from "@/core/vfxBridge";
import { RENDER_DEPTH } from "@/vfx/renderDepth";
import type Phaser from "phaser";
import { InkBrushStroke } from "./inkBrushStroke";

type Cue = NonNullable<ReturnType<typeof inkCombatVfx>>;

export class InkCombatVfx {
  private readonly graphic: Phaser.GameObjects.Graphics;
  private readonly brush = new InkBrushStroke();
  private readonly active: { cue: Cue; age: number }[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
  ) {
    this.graphic = scene.add.graphics().setDepth(RENDER_DEPTH.toast - 6);
  }

  add(cue: Cue): void {
    if (this.active.length >= 8) this.active.shift();
    this.active.push({ cue, age: 0 });
  }

  update(sec: number): void {
    const g = this.graphic;
    if (this.active.length === 0) return;
    g.clear();
    const lifetime = this.reducedMotion ? 0.13 : 0.32;
    let end = 0;
    for (const entry of this.active) {
      entry.age += sec;
      const t = entry.age / lifetime;
      if (t >= 1) continue;
      this.active[end++] = entry;
      const { cue, x, y, payload } = entry.cue;
      const px = Math.round(x);
      const py = Math.round(y);
      const alpha = 1 - t;
      if (cue === "ink.cue.polarity_break") {
        const dx = Number(payload.dx) || 0;
        const dy = Number(payload.dy) || 0;
        const length = Math.hypot(dx, dy) || 1;
        const sx = (dx / length) * 19;
        const sy = (dy / length) * 19;
        this.brush.sweep(
          g,
          px - sx,
          py - sy,
          sx * 2,
          sy * 2,
          alpha,
          4,
          0,
          0.43,
        );
      } else if (cue !== "ink.cue.tri_chain" || payload.burst === true) {
        const seal = cue === "ink.cue.perfect_invert";
        const absorb = cue === "ink.cue.absorb";
        const radius = this.reducedMotion
          ? 12
          : absorb
            ? 4 + 21 * alpha
            : 6 + t * 30;
        g.lineStyle(
          seal ? 2 : 1,
          seal ? 0xdb382d : 0xece4cf,
          alpha * 0.85,
        ).strokeCircle(px, py, Math.round(radius));
        if (seal) g.strokeRect(px - 3, py - 3, 6, 6);
        else if (!absorb)
          g.lineStyle(1, 0x413540, alpha).strokeCircle(
            px,
            py,
            Math.round(radius + 4),
          );
      }
    }
    this.active.length = end;
  }

  destroy(): void {
    this.graphic.destroy();
  }
}
