import type { EnemyDef } from "@/core/dataTypes";
import type { EnemyState } from "@/core/types";
import type { EnemyInkPolarity } from "@/features/ink/sim/inkAbilityConfig";
import { RENDER_DEPTH, entityDepthAt } from "@/vfx/renderDepth";
import type Phaser from "phaser";
import {
  OUTLINE_ENEMY,
  OUTLINE_TEXTURE,
  alignSnowWeaselOutline,
  makeSnowWeaselOutline,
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
  private polarityOutline?: Phaser.GameObjects.Image;
  private polarityDetail?: Phaser.GameObjects.Graphics;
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
    polarity?: EnemyInkPolarity,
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
    this.syncInkEdge(polarity);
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

  private syncInkEdge(polarity?: EnemyInkPolarity): void {
    if (!polarity) {
      this.polarityOutline?.setVisible(false);
      this.polarityDetail?.setVisible(false);
      return;
    }
    const sprite = this.sprite;
    const key = `${sprite.texture.key}:ink-edge:${polarity}`;
    if (!this.scene.textures.exists(key)) {
      const source = sprite.texture.getSourceImage();
      if (
        !(
          source instanceof HTMLCanvasElement ||
          source instanceof HTMLImageElement
        )
      )
        return;
      const paper = polarity === "white";
      const edge = makeSnowWeaselOutline(
        source,
        paper ? [249, 244, 226, 255] : [39, 30, 45, 255],
        !paper,
      );
      this.scene.textures.addCanvas(key, edge);
    }
    this.polarityOutline ??= this.scene.add.image(sprite.x, sprite.y, key);
    if (this.polarityOutline.texture.key !== key)
      this.polarityOutline.setTexture(key);
    alignSnowWeaselOutline(this.polarityOutline, sprite, 0.02);
    this.polarityOutline.setScale(sprite.scaleX, sprite.scaleY);
    this.polarityDetail ??= this.scene.add.graphics();
    const x = Math.round(sprite.x);
    const y = Math.round(sprite.y - sprite.displayHeight * 0.42);
    const ink = polarity === "black";
    this.polarityDetail
      .clear()
      .setVisible(true)
      .setDepth(sprite.depth + 0.03)
      .setAlpha(sprite.alpha)
      .fillStyle(ink ? 0xf44737 : 0xfff8df);
    if (ink) this.polarityDetail.fillRect(x + (sprite.flipX ? -3 : 2), y, 2, 1);
    else
      this.polarityDetail
        .fillRect(x - 5, y - 3, 1, 1)
        .fillRect(x + 5, y - 5, 1, 1);
  }

  private culled = false;

  setCulled(value: boolean): void {
    if (this.culled === value) return;
    this.culled = value;
    this.sprite.setVisible(!value);
    this.shadow.setVisible(!value);
    if (value) {
      this.telegraph?.setVisible(false);
      this.outline?.setVisible(false);
      this.syncInkEdge(undefined);
    }
  }

  setActive(value: boolean) {
    this.culled = false;
    this.tint = "normal";
    this.sprite.clearTint().setScale(1);
    this.lastHp = Number.NaN;
    this.impactTime = Number.NEGATIVE_INFINITY;
    this.bufferedHp = 0;
    this.sprite.setVisible(value).setActive(value);
    this.shadow.setVisible(value);
    this.telegraph?.clear().setVisible(false);
    this.outline?.setVisible(false);
    this.syncInkEdge(undefined);
  }
  destroy() {
    this.sprite.destroy();
    this.shadow.destroy();
    this.telegraph?.destroy();
    this.outline?.destroy();
    this.polarityOutline?.destroy();
    this.polarityDetail?.destroy();
  }
}
