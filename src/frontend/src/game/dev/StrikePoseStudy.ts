import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import type Phaser from "phaser";
import type { EntityViews } from "../world/EntityViews";

const HOLD_MS = 50;

/** Compares a single-target Adventure counter with an optional render-only hold. */
export class StrikePoseStudy {
  private pending?: string;
  private target?: string;
  private untilMs = 0;
  private readonly paused: Phaser.GameObjects.Sprite[] = [];

  observe(events: readonly GameEvent[]): void {
    let swinging = false;
    let target: string | undefined;
    for (const { type, payload } of events) {
      if (type === EVT.swing) {
        swinging = true;
        target = undefined;
      } else if (
        swinging &&
        type === EVT.hit &&
        payload.kind === "strike" &&
        typeof payload.targetId === "string"
      ) {
        target ??= payload.targetId;
      } else if (
        type === EVT.COMBAT_RIPOSTE_STRIKE &&
        payload.adventure === true &&
        payload.hitCount === 1 &&
        target
      ) {
        this.pending = target;
      }
    }
  }

  beforeSync(nowMs: number): string | undefined {
    if (nowMs >= this.untilMs) this.release();
    return this.target;
  }

  afterSync(nowMs: number, views: EntityViews): void {
    if (!this.pending) return;
    this.release();
    const target = this.pending;
    this.pending = undefined;
    const enemy = views.enemySprite(target);
    if (!enemy) return;
    this.target = target;
    this.untilMs = nowMs + HOLD_MS;
    for (const sprite of [views.hero, enemy]) {
      if (!sprite.anims.isPlaying || sprite.anims.isPaused) continue;
      sprite.anims.pause();
      this.paused.push(sprite);
    }
  }

  release(): void {
    if (!this.target) return;
    for (const sprite of this.paused) {
      if (sprite.scene) sprite.anims.resume();
    }
    this.paused.length = 0;
    this.target = undefined;
  }
}
