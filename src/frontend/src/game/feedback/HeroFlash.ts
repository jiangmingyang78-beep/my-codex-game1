import { getPlayerFeedback } from "@/core/playerFeedback";
import type Phaser from "phaser";

/** Reapply the flash during overlay sync, after the hero view updates its tint. */
export class HeroFlash {
  target: Phaser.GameObjects.Sprite | null = null;
  private remainingMs = 0;
  private color = 0xffd43b;

  trigger(ms: number, color: number): void {
    this.remainingMs = ms;
    this.color = color;
  }

  update(dt: number): void {
    this.remainingMs = Math.max(0, this.remainingMs - dt);
  }

  sync(): void {
    if (
      this.remainingMs > 0 &&
      this.target?.scene &&
      getPlayerFeedback().heroFlashes
    )
      this.target.setTintFill(this.color);
  }
}
