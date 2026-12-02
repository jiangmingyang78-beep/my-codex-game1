import type { EnemyDef } from "@/core/dataTypes";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { RENDER_DEPTH, entityDepthAt } from "@/vfx/renderDepth";
import type Phaser from "phaser";
import { getAdventureSpecial } from "./adventureSpecialEnemies";
import {
  OUTLINE_ENEMY,
  OUTLINE_TEXTURE,
  alignSnowWeaselOutline,
} from "./snowWeaselOutline";

/** Phaser view. The rules layer owns position and collision. */
export class EnemyEntity {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly shadow: Phaser.GameObjects.Image;
  private telegraph?: Phaser.GameObjects.Graphics;
  private outline?: Phaser.GameObjects.Image;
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
    state: RunState,
    sys: Systems,
    fade = 1,
    holdPose = false,
  ) {
    const { x, y } = enemy;
    const depth = entityDepthAt(y, sys.world.heightTiles * tileSize);
    this.sprite.setPosition(x, y);
    if (!holdPose) this.sprite.setFlipX(enemy.dirX < 0);
    if (this.sprite.depth !== depth) this.sprite.setDepth(depth);
    this.shadow.setPosition(x, y + 1);
    const shadowDepth = depth + RENDER_DEPTH.entityOffset.shadow;
    if (this.shadow.depth !== shadowDepth) this.shadow.setDepth(shadowDepth);
    const tint =
      (enemy.hurtTimer ?? 0) > 0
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
    const alpha = (tint === "hurt" ? 0.65 : 1) * fade;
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
    const special = getAdventureSpecial(
      enemy.enemyId,
      this.definition?.specialKey,
    );
    if (
      special?.renderOverlay &&
      (!special.isUnlocked ||
        (state && sys && special.isUnlocked(enemy, state, sys)))
    ) {
      this.telegraph ??= this.scene.add
        .graphics()
        .setDepth(RENDER_DEPTH.legacyTelegraph);
      const overlay = this.telegraph;
      overlay.clear();
      if (!overlay.visible) overlay.setVisible(true);
      if (overlay.alpha !== fade) overlay.setAlpha(fade);
      special.renderOverlay(overlay, enemy, tileSize);
    } else if (this.telegraph?.visible) {
      this.telegraph.clear().setVisible(false);
    }
  }

  setActive(value: boolean) {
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
