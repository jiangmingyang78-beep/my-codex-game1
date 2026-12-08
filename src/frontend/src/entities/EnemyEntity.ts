import type { EnemyDef } from "@/core/dataTypes";
import type { EnemyState } from "@/core/types";
import { RENDER_DEPTH, entityDepthAt } from "@/vfx/renderDepth";
import type Phaser from "phaser";
import {
  OUTLINE_ENEMY,
  OUTLINE_TEXTURE,
  alignSnowWeaselOutline,
} from "./snowWeaselOutline";

export type SpecialOverlayRenderer = (
  graphics: Phaser.GameObjects.Graphics,
  enemy: EnemyState,
  tileSize: number,
) => void;

/** Phaser view. The rules layer owns position and collision. */
export class EnemyEntity {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly shadow: Phaser.GameObjects.Image;
  private telegraph?: Phaser.GameObjects.Graphics;
  private outline?: Phaser.GameObjects.Image;
  private lastHp = Number.NaN;
  private impactTime = Number.NEGATIVE_INFINITY;
  private impactX = 0;
  private impactY = 0;
  hitThisFrame = false;
  bufferedHp = 0;

  private tint: "normal" | "hurt" | "windup" = "normal";

  constructor(
    private readonly scene: Phaser.Scene,
    key: string,
    origin: { x: number; y: number },
    shadowKey: string,
    readonly definition?: EnemyDef,
  ) {
    this.sprite = scene.add.sprite(0, 0, key).setOrigin(origin.x, origin.y);
    this.shadow = scene.add.image(0, 0, shadowKey).setOrigin(0.5);
  }

  sync(
    enemy: EnemyState,
    tileSize: number,
    worldHeightPx: number,
    fade = 1,
    holdPose = false,
    renderOverlay?: SpecialOverlayRenderer,
    sourceX = enemy.x,
    sourceY = enemy.y,
  ) {
    const { x, y } = enemy;
    const now = this.scene.time.now;
    this.hitThisFrame = enemy.hp < this.lastHp;
    if (this.hitThisFrame) {
      this.bufferedHp = Math.max(this.bufferedHp, this.lastHp);
      this.impactTime = now;
      const dist = Math.hypot(x - sourceX, y - sourceY) || 1;
      this.impactX = (x - sourceX) / dist;
      this.impactY = (y - sourceY) / dist;
    }
    this.lastHp = enemy.hp;
    const age = now - this.impactTime;
    if (age > 170)
      this.bufferedHp = Math.max(
        enemy.hp,
        this.bufferedHp -
          (this.scene.game.loop.delta *
            Math.max(1, this.definition?.maxHp ?? enemy.hp)) /
            420,
      );
    const recoil = Math.max(0, 1 - age / 105);
    const depth = entityDepthAt(y, worldHeightPx);
    this.sprite
      .setPosition(x + this.impactX * recoil * 2, y + this.impactY * recoil * 2)
      .setScale(1 + recoil * 0.07, 1 - recoil * 0.07);
    if (!holdPose) this.sprite.setFlipX(enemy.dirX < 0);
    if (this.sprite.depth !== depth) this.sprite.setDepth(depth);
    this.shadow.setPosition(x, y + 1);
    const shadowDepth = depth + RENDER_DEPTH.entityOffset.shadow;
    if (this.shadow.depth !== shadowDepth) this.shadow.setDepth(shadowDepth);
    const tint = this.hitThisFrame
      ? "hurt"
      : enemy.phase === "windup"
        ? "windup"
        : "normal";
    if (this.tint !== tint) {
      if (tint === "hurt") this.sprite.setTintFill(0xffffff);
      else if (tint === "windup") this.sprite.setTint(0xff9a8a);
      else this.sprite.clearTint();
      this.tint = tint;
    }
    const alpha = fade;
    if (this.sprite.alpha !== alpha) this.sprite.setAlpha(alpha);
    if (this.shadow.alpha !== fade) this.shadow.setAlpha(fade);
    if (
      enemy.enemyId === OUTLINE_ENEMY &&
      enemy.phase === "windup" &&
      !(
        import.meta.env.DEV &&
        this.scene.registry.get("winterOutlineQa") === false
      )
    ) {
      this.outline ??= this.scene.add.image(x, y, OUTLINE_TEXTURE);
      alignSnowWeaselOutline(this.outline, this.sprite);
    } else this.outline?.setVisible(false);
    if (renderOverlay) {
      this.telegraph ??= this.scene.add
        .graphics()
        .setDepth(RENDER_DEPTH.legacyTelegraph);
      const overlay = this.telegraph;
      overlay.clear();
      if (!overlay.visible) overlay.setVisible(true);
      if (overlay.alpha !== fade) overlay.setAlpha(fade);
      renderOverlay(overlay, enemy, tileSize);
    } else if (this.telegraph?.visible) {
      this.telegraph.clear().setVisible(false);
    }
  }

  setActive(value: boolean) {
    this.tint = "normal";
    this.sprite.clearTint().setScale(1);
    this.lastHp = Number.NaN;
    this.impactTime = Number.NEGATIVE_INFINITY;
    this.bufferedHp = 0;
    this.sprite.setVisible(value).setActive(value);
    this.shadow.setVisible(value);
    this.telegraph?.clear().setVisible(false);
    this.outline?.setVisible(false);
  }
  destroy() {
    this.sprite.destroy();
    this.shadow.destroy();
    this.telegraph?.destroy();
    this.outline?.destroy();
  }
}
