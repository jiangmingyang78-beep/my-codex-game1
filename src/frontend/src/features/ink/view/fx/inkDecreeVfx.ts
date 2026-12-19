import type { inkGestureVisual } from "@/core/vfxBridge";
import { RENDER_DEPTH } from "@/game/renderDepth";
import type Phaser from "phaser";
import type { CombatFeelController } from "../../../../game/feedback/CombatFeelController";
import { InkBeatState } from "./inkBeatState";
import { INK_GESTURE_FX_SEC, drawInkGestureMark } from "./inkBrushSweep";
import { InkDecreeSequence } from "./inkDecreeSequence";
import { InkMiracleState, type reshapeMiracle } from "./inkMiracleState";

/** Align the first flash and camera hit with the scheduled bronze strike. */
export class InkDecreeVfx extends InkBeatState {
  private readonly sequence: InkDecreeSequence;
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
    scene: Phaser.Scene,
    combat: Pick<CombatFeelController, "triggerImpact">,
  ) {
    super();
    this.sequence = new InkDecreeSequence(scene.time, combat, this);
    this.graphic = scene.add.graphics().setDepth(RENDER_DEPTH.iceImpact + 0.1);
  }

  start(
    x: number,
    y: number,
    flashMs: number,
    kind: "stage" | "reshape" | "rift",
    manifestation?: ReturnType<typeof reshapeMiracle>,
  ): void {
    this.sequence.start(x, y, flashMs, kind, manifestation);
  }

  triggerRevert(x: number, y: number): void {
    this.sequence.cancel();
    super.triggerRevert(x, y);
  }

  destroy(): void {
    this.sequence.cancel();
    this.graphic.destroy();
  }
}
