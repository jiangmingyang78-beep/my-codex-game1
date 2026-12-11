import type { RunState, Systems } from "@/core";
import { getPlayerFeedback } from "@/core/playerFeedback";
import { featureVisual } from "@/game/features/viewFeatureRegistry";
import { VISUAL } from "@/game/features/visualAttributes";
import { isHeroDashActive, isHeroDashInvulnerable } from "@/systems/movement";
import { getBucklerCooldownSec } from "@/systems/survival";
import type Phaser from "phaser";
import { RENDER_DEPTH, entityDepthAt } from "../renderDepth";
import { setHeroLighting } from "../textures/heroLighting";
import { TEX, type TextureGenerator } from "../textures/registerTextures";
import { EnemyViews } from "./EnemyViews";
import { GroundLootViews } from "./GroundLootViews";
import { HeroArtLayers } from "./HeroArtLayers";
import {
  type HeroAnimSignals,
  resolveHeroVisual,
  syncHeroAnimation,
} from "./heroAnimations";
import { worldPointVisible } from "./viewCull";

/** Hero, enemies, ground loot and projectiles synchronized from RunState. */
export class EntityViews {
  readonly hero: Phaser.GameObjects.Sprite;
  private readonly heroArt: HeroArtLayers;
  private readonly heroShadow: Phaser.GameObjects.Image;
  private readonly heroShield: Phaser.GameObjects.Graphics;
  private readonly enemies: EnemyViews;
  private lastX = Number.NaN;
  private lastY = Number.NaN;
  private lastHeroId = "";
  private lastHp = -1;
  private hurtUntilSec = 0;
  private flashUntilSec = 0;
  private shieldDrawn = false;
  private readonly heroAnimState: HeroAnimSignals = {
    dead: false,
    hurt: false,
    dashing: false,
    attacking: false,
    moving: false,
    facingX: 0,
  };
  private readonly loot: GroundLootViews;
  private readonly freeShots: Phaser.GameObjects.Image[] = [];
  private readonly liveShots = new Set<string>();
  private readonly shots = new Map<string, Phaser.GameObjects.Image>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sys: Systems,
    gen: TextureGenerator,
    heroId: string,
    private readonly normalLighting = false,
    flameDepth?: (hero: Phaser.GameObjects.Sprite) => number,
  ) {
    this.loot = new GroundLootViews(scene, gen);
    const visual = resolveHeroVisual(scene, heroId);
    this.lastHeroId = heroId;
    this.hero = scene.add
      .sprite(0, 0, visual.textureKey)
      .setOrigin(visual.originX, visual.originY)
      .setScale(1);
    if (normalLighting) setHeroLighting(this.hero);
    this.heroArt = new HeroArtLayers(
      scene,
      this.hero,
      normalLighting,
      flameDepth,
    );
    this.heroShadow = scene.add.image(0, 0, TEX.shadow).setOrigin(0.5, 0.5);
    this.heroShield = scene.add.graphics();
    this.enemies = new EnemyViews(scene, sys);
  }

  get torchOrigin(): Readonly<{ x: number; y: number }> {
    return this.heroArt.torchOrigin;
  }

  enemyDefeated(
    id: string,
    x: number,
    y: number,
    state: RunState,
    ink: boolean,
  ): void {
    this.enemies.defeat(id, x, y, state, ink);
  }

  enemySprite(enemyId: string): Phaser.GameObjects.Sprite | null {
    return this.enemies.sprite(enemyId);
  }

  sync(state: RunState, timeSec: number, heldTarget?: string): void {
    this.syncHero(state, timeSec, heldTarget !== undefined);
    this.enemies.sync(state, heldTarget);
    this.loot.sync(state, timeSec);
    this.liveShots.clear();
    for (const shot of state.projectiles) {
      this.liveShots.add(shot.id);
      let image = this.shots.get(shot.id);
      if (!worldPointVisible(this.scene.cameras.main, shot.x, shot.y)) {
        image?.setVisible(false);
        continue;
      }
      if (image && !image.visible) image.setVisible(true);
      if (!image) {
        image =
          this.freeShots.pop() ??
          this.scene.add
            .image(0, 0, TEX.projectile)
            .setDepth(RENDER_DEPTH.projectile);
        image.setVisible(true);
        this.shots.set(shot.id, image);
      }
      image.setPosition(shot.x, shot.y);
      const tint =
        shot.inkPolarity === "white"
          ? 0xfff1d2
          : shot.inkPolarity === "black"
            ? 0xda473b
            : 0xffffff;
      if (image.tintTopLeft !== tint) image.setTint(tint);
    }
    for (const [id, image] of this.shots)
      if (!this.liveShots.has(id)) {
        this.freeShots.push(image.setVisible(false));
        this.shots.delete(id);
      }
  }

  private syncHero(state: RunState, timeSec: number, holdPose: boolean): void {
    const { hero } = state;
    const visual = resolveHeroVisual(this.scene, state.heroId);
    if (
      this.hero.texture.key !== visual.textureKey ||
      this.lastHeroId !== state.heroId
    ) {
      if (visual.kind === "static" && this.hero.anims.isPlaying)
        this.hero.stop();
      this.hero
        .setTexture(visual.textureKey)
        .setOrigin(visual.originX, visual.originY)
        .setScale(1);
      if (this.normalLighting) setHeroLighting(this.hero);
      this.lastHeroId = state.heroId;
      this.lastHp = hero.hp;
    }
    if (this.lastHp >= 0 && hero.hp < this.lastHp) {
      this.hurtUntilSec = timeSec + 0.22;
      this.flashUntilSec = timeSec + 0.09;
    }
    this.lastHp = hero.hp;

    const moving =
      Number.isFinite(this.lastX) &&
      Math.hypot(hero.x - this.lastX, hero.y - this.lastY) > 0.15;
    this.lastX = hero.x;
    this.lastY = hero.y;

    const dead = state.status === "dead";
    const dashActive = !dead && isHeroDashActive(state);
    const dashInvuln = !dead && isHeroDashInvulnerable(state);

    const px = Math.round(hero.x);
    const py = Math.round(hero.y);
    const { heightTiles, tileSize } = this.sys.world;
    const depth = entityDepthAt(hero.y, heightTiles * tileSize);
    if (this.hero.depth !== depth) this.hero.setDepth(depth);

    const bodyY =
      visual.kind !== "sheet" && !dead && moving
        ? py + Math.round(Math.sin(timeSec * 16) * 0.6)
        : py;
    if (
      this.hero.x !== px ||
      this.hero.y !== bodyY ||
      this.hero.z !== 0 ||
      this.hero.w !== 0
    )
      this.hero.setPosition(px, bodyY);
    if (visual.kind === "sheet") {
      const anim = this.heroAnimState;
      anim.dead = dead;
      anim.hurt = !dead && timeSec < this.hurtUntilSec;
      anim.dashing = dashActive;
      anim.attacking = !dead && hero.attackAnimSec > 0;
      anim.moving = moving;
      anim.facingX = hero.facingX;
      if (!holdPose) syncHeroAnimation(this.hero, state.heroId, anim);
    } else if (!holdPose && Math.abs(hero.facingX) > 0.05) {
      this.hero.setFlipX(hero.facingX < 0);
    }

    const blinking =
      !dead && hero.invulnerableSec > 0 && Math.floor(timeSec * 16) % 2 === 0;
    let alpha = 1;
    if (dashInvuln) alpha = 0.4;
    else if (blinking && getPlayerFeedback().heroFlashes) alpha = 0.35;
    if (this.hero.alpha !== alpha) this.hero.setAlpha(alpha);
    if (
      !dead &&
      timeSec < this.flashUntilSec &&
      getPlayerFeedback().heroFlashes
    )
      this.hero.setTintFill(0xffffff);
    else if (dashInvuln) this.hero.setTint(0x9fd8ff);
    else if (this.hero.isTinted) this.hero.clearTint();
    this.heroArt.sync(
      visual.kind === "sheet" ? visual.emissiveKey : null,
      visual.kind === "sheet" && visual.emissiveTorch,
      hero.light > 0,
    );
    this.heroArt.syncInkSovereignty(
      featureVisual(state, VISUAL.heroPalette),
      featureVisual(state, VISUAL.paletteInverted) > 0,
      timeSec,
    );

    if (
      this.heroShadow.x !== px ||
      this.heroShadow.y !== py + 1 ||
      this.heroShadow.z !== 0 ||
      this.heroShadow.w !== 0
    )
      this.heroShadow.setPosition(px, py + 1);
    const shadowDepth = depth + RENDER_DEPTH.entityOffset.shadow;
    if (this.heroShadow.depth !== shadowDepth)
      this.heroShadow.setDepth(shadowDepth);
    if (this.shieldDrawn) this.heroShield.clear();
    const bucklerCd = getBucklerCooldownSec(state, this.sys);
    this.shieldDrawn = !dead && bucklerCd !== null && bucklerCd <= 0;
    if (this.shieldDrawn) {
      const faceAngle = Math.atan2(
        hero.facingY,
        hero.facingX || (hero.facingY ? 0 : 1),
      );
      const halfArc = (52 * Math.PI) / 180;
      const alpha = 0.72 + Math.sin(timeSec * 5) * 0.14;
      const shieldDepth = depth + RENDER_DEPTH.entityOffset.shield;
      if (this.heroShield.depth !== shieldDepth)
        this.heroShield.setDepth(shieldDepth);
      this.heroShield
        .lineStyle(1, 0xb8d8f0, alpha)
        .beginPath()
        .arc(px, bodyY - 6, 9, faceAngle - halfArc, faceAngle + halfArc, false)
        .strokePath();
    }
  }
}
