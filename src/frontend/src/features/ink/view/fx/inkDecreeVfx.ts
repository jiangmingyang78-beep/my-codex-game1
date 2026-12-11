import type { inkGestureVisual } from "@/core/vfxBridge";
import { RENDER_DEPTH } from "@/game/renderDepth";
import type Phaser from "phaser";
import type { CombatFeelController } from "../../../../game/feedback/CombatFeelController";
import { InkBeatState } from "./inkBeatState";
import { INK_GESTURE_FX_SEC, drawInkGestureMark } from "./inkBrushSweep";
import { InkMiracleState, type reshapeMiracle } from "./inkMiracleState";
import { INK_CHIME_PRELUDE_SEC } from "./inkPhysicalSynth";

/** Align the first flash and camera hit with the scheduled bronze strike. */
export class InkDecreeVfx extends InkBeatState {
  private strike?: Phaser.Time.TimerEvent;
  readonly miracle = new InkMiracleState();
  private mark?: NonNullable<ReturnType<typeof inkGestureVisual>>;
  private markSec = 0;
  private readonly graphic: Phaser.GameObjects.Graphics;

  private readonly line = (
    x: number,
    y: number,
    endX: number,
    endY: number,
    color: number,
    width: number,
    alpha: number,
  ) =>
    this.graphic.lineStyle(width, color, alpha).lineBetween(x, y, endX, endY);

  gesture(mark: NonNullable<ReturnType<typeof inkGestureVisual>>): void {
    this.mark = mark;
    this.markSec = 0;
  }

  drawGesture(sec: number, reducedMotion: boolean): void {
    if (!this.mark) return;
    const g = this.graphic;
    g.clear();
    this.markSec += sec;
    if (this.markSec >= INK_GESTURE_FX_SEC) {
      this.mark = undefined;
      return;
    }
    drawInkGestureMark(
      this.mark,
      reducedMotion ? 0.27 : this.markSec / INK_GESTURE_FX_SEC,
      this.line,
    );
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly combat: CombatFeelController,
  ) {
    super();
    this.graphic = scene.add.graphics().setDepth(RENDER_DEPTH.iceImpact + 0.1);
  }

  start(
    x: number,
    y: number,
    flashMs: number,
    kind: "stage" | "reshape" | "rift",
    manifestation?: ReturnType<typeof reshapeMiracle>,
  ): void {
    this.clearStrike();
    const reshape = kind === "reshape";
    const strike = () => {
      this.strike = undefined;
      this.combat.triggerImpact(
        50,
        {
          durationMs: reshape ? 180 : 150,
          intensity: reshape ? 0.0075 : 0.006,
        },
        reshape ? 0.045 : 0.04,
        true,
      );
      this.triggerDecree(x, y, flashMs);
      const burst = kind === "rift" ? "rift" : manifestation;
      if (burst) this.miracle.burst(burst, x, y);
    };
    if (kind === "rift") {
      strike();
      return;
    }
    this.prepareDecree(x, y);
    this.strike = this.scene.time.delayedCall(
      INK_CHIME_PRELUDE_SEC * 1000,
      strike,
    );
  }

  triggerRevert(x: number, y: number): void {
    this.clearStrike();
    super.triggerRevert(x, y);
  }

  destroy(): void {
    this.clearStrike();
    this.graphic.destroy();
  }

  private clearStrike(): void {
    this.strike?.remove(false);
    this.strike = undefined;
  }
}
