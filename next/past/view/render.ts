import type Phaser from "phaser";
import { pastContent } from "../sim/combat/content";
import { fireRadius } from "../sim/combat/light";
import type { Bonus, DropId, PastEvent, PastState } from "../sim/combat/types";
import { makeSprites } from "./sprites";

/**
 * Card 1.4 view rendering: pooled 16px sprites (sprites.ts), hit
 * feedback from sim events, and a darkness layer outside fire light.
 * The view reads state and events only; knockback and flash timing
 * are sim rules, this file only shows them. With reduced motion
 * there is no shake and no flash (constitution V-5).
 */
export const ENEMY_STYLE: Record<string, { color: number; shape: string }> = {
  frost_rat: { color: 0x9fb4c4, shape: "rat" },
  snow_weasel: { color: 0xdfe9f2, shape: "weasel" },
  ash_wolf: { color: 0x6b7c8c, shape: "wolf" },
  shadow_lynx: { color: 0x39465a, shape: "lynx" },
  frost_crow: { color: 0x222d3d, shape: "crow" },
  mill_spider: { color: 0x7a6a8c, shape: "spider" },
  ice_ram: { color: 0xb8d4e4, shape: "ram" },
  cinder_husk: { color: 0x4a3a34, shape: "husk" },
  mill_overseer: { color: 0x75828e, shape: "overseer" },
  summit_pyre_warden: { color: 0x5a4a52, shape: "warden" },
};

export const DROP_STYLE: Record<DropId, { color: number; shape: string }> = {
  raw_meat: { color: 0xa9a4a8, shape: "meat" },
  berry: { color: 0x6a7fc4, shape: "berry" },
  pelt: { color: 0x86837d, shape: "pelt" },
  feather: { color: 0xdfe9f2, shape: "feather" },
  fiber: { color: 0x8aa88c, shape: "fiber" },
  stone: { color: 0x9aa4ae, shape: "stone" },
  charcoal: { color: 0x2c2c30, shape: "charcoal" },
  wood: { color: 0x6e6a64, shape: "wood" },
};

/**
 * Non-sprite view colours. Warm entries are only the fire weapon's
 * shot and ring; the telegraph is a cold violet ring, shape-coded.
 * render.test.ts scans this table (and the sprite/tile palettes).
 */
export const VIEW_COLOURS = {
  telegraph: 0xc46ae8,
  slash: 0xe8eef4,
  slashEdge: 0x7fd8e8,
  aura: 0xd8f6fc,
  auraTick: 0x7fd8e8,
  fireShot: 0xff9a3c,
  fireRing: 0xffb347,
  bossBar: 0x7fd8e8,
  bossBarBack: 0x10151c,
  flash: 0xffffff,
  darkness: 0x060a12,
  numberText: "#e8eef4",
  numberStroke: "#10151c",
  heroHurtNumber: "#9fd0e8",
  critNumber: "#ffffff",
  hitNumber: "#d8e4ee",
} as const;

export interface FeedbackCounts {
  shakes: number;
  flashes: number;
  damageNumbers: number;
  puffs: number;
}

interface Floater {
  text: Phaser.GameObjects.Text;
  born: number;
  life: number;
  x: number;
  y: number;
}

interface Puff {
  image: Phaser.GameObjects.Image;
  born: number;
  life: number;
}

const MAX_FLOATERS = 48;
const MAX_PUFFS = 64;

export class PastRenderer {
  readonly feedback: FeedbackCounts = { shakes: 0, flashes: 0, damageNumbers: 0, puffs: 0 };
  private readonly scene: Phaser.Scene;
  private readonly reducedMotion: boolean;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly darkness: Phaser.GameObjects.RenderTexture;
  private readonly lightHole: Phaser.GameObjects.Image;
  private readonly enemyPool: Phaser.GameObjects.Image[] = [];
  private readonly gemPool: Phaser.GameObjects.Image[] = [];
  private readonly shotPool: Phaser.GameObjects.Image[] = [];
  private readonly fireSprites = new Map<string, Phaser.GameObjects.Image>();
  private readonly fireGlows = new Map<string, Phaser.GameObjects.Image>();
  private readonly lanternGlow: Phaser.GameObjects.Image;
  private readonly heroSprite: Phaser.GameObjects.Image;
  private readonly floaters: Floater[] = [];
  private readonly puffs: Puff[] = [];
  private readonly prevX = new Map<number, number>();
  private heroFlashUntil = 0;

  constructor(scene: Phaser.Scene, reducedMotion: boolean) {
    this.scene = scene;
    this.reducedMotion = reducedMotion;
    makeSprites(scene);
    this.makeLightHole();
    this.graphics = scene.add.graphics().setDepth(35);
    this.heroSprite = scene.add.image(0, 0, "px-hero").setDepth(21);
    this.lightHole = scene.add.image(0, 0, "light-hole").setVisible(false);
    this.makeWarmGlow();
    this.lanternGlow = scene.add
      .image(0, 0, "warm-glow")
      .setDepth(51)
      .setBlendMode("ADD")
      .setAlpha(0.16)
      .setDisplaySize(150, 150);
    this.darkness = scene.add
      .renderTexture(0, 0, scene.scale.width, scene.scale.height)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(50);
    scene.scale.on("resize", (size: Phaser.Structs.Size) => {
      this.darkness.resize(size.width, size.height);
    });
  }

  /** Radial gradient used to erase light holes in the darkness. */
  private makeLightHole(): void {
    if (this.scene.textures.exists("light-hole")) return;
    const size = 256;
    const texture = this.scene.textures.createCanvas("light-hole", size, size);
    if (!texture) throw new Error("could not create light texture");
    const ctx = texture.getContext();
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.7, "rgba(255,255,255,0.85)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    texture.refresh();
  }

  private makeWarmGlow(): void {
    if (this.scene.textures.exists("warm-glow")) return;
    const size = 256;
    const texture = this.scene.textures.createCanvas("warm-glow", size, size);
    if (!texture) throw new Error("could not create glow texture");
    const ctx = texture.getContext();
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(255,166,66,0.8)");
    gradient.addColorStop(0.55, "rgba(255,120,40,0.32)");
    gradient.addColorStop(1, "rgba(255,100,30,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    texture.refresh();
  }

  private pooled(
    pool: Phaser.GameObjects.Image[],
    index: number,
    depth: number,
  ): Phaser.GameObjects.Image {
    let image = pool[index];
    if (!image) {
      image = this.scene.add.image(0, 0, "px-puff").setDepth(depth);
      pool[index] = image;
    }
    image.setVisible(true);
    return image;
  }

  private hideFrom(pool: Phaser.GameObjects.Image[], index: number): void {
    for (let i = index; i < pool.length; i++) pool[i].setVisible(false);
  }

  /** Sim events become feedback; called once per fixed step. */
  onEvents(events: readonly PastEvent[], state: PastState, nowMs: number): void {
    for (const event of events) {
      if (event.type === "hit") {
        if (!this.reducedMotion) this.feedback.flashes++;
        this.spawnNumber(event.x, event.y - 14, Math.round(event.amount), event.crit, nowMs);
      } else if (event.type === "kill") {
        this.spawnPuff(event.x, event.y, event.boss ? 3 : 1.4, nowMs);
      } else if (event.type === "hurt") {
        this.heroFlashUntil = nowMs + 160;
        if (!this.reducedMotion) {
          this.feedback.flashes++;
          this.feedback.shakes++;
          this.scene.cameras.main.shake(140, 0.004);
        }
        this.spawnNumber(state.hero.x, state.hero.y - 18, Math.round(event.amount), false, nowMs, true);
      }
    }
  }

  private spawnNumber(
    x: number,
    y: number,
    amount: number,
    crit: boolean,
    nowMs: number,
    heroHurt = false,
  ): void {
    if (amount <= 0) return;
    let floater = this.floaters.find((item) => nowMs - item.born >= item.life);
    if (!floater) {
      if (this.floaters.length >= MAX_FLOATERS) return;
      const text = this.scene.add
        .text(0, 0, "", {
          fontFamily: "system-ui, sans-serif",
          fontSize: "11px",
          color: VIEW_COLOURS.numberText,
          stroke: VIEW_COLOURS.numberStroke,
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(60);
      floater = { text, born: 0, life: 0, x: 0, y: 0 };
      this.floaters.push(floater);
    }
    floater.born = nowMs;
    floater.life = crit ? 900 : 650;
    floater.x = x;
    floater.y = y;
    floater.text
      .setText(String(amount))
      .setFontSize(crit ? 15 : 11)
      .setColor(heroHurt ? VIEW_COLOURS.heroHurtNumber : crit ? VIEW_COLOURS.critNumber : VIEW_COLOURS.hitNumber)
      .setPosition(x, y)
      .setAlpha(1)
      .setVisible(true);
    this.feedback.damageNumbers++;
  }

  private spawnPuff(x: number, y: number, scale: number, nowMs: number): void {
    let puff = this.puffs.find((item) => nowMs - item.born >= item.life);
    if (!puff) {
      if (this.puffs.length >= MAX_PUFFS) return;
      const image = this.scene.add.image(0, 0, "px-puff").setDepth(30);
      puff = { image, born: 0, life: 0 };
      this.puffs.push(puff);
    }
    puff.born = nowMs;
    puff.life = this.reducedMotion ? 1 : 420;
    puff.image.setPosition(x, y).setScale(scale).setAlpha(0.85).setVisible(!this.reducedMotion);
    this.feedback.puffs++;
  }

  update(state: PastState, nowMs: number): void {
    const g = this.graphics;
    g.clear();

    // Fires: sprite swaps to the low flame as fuel runs down.
    for (const fire of state.fires) {
      let sprite = this.fireSprites.get(fire.id);
      if (!sprite) {
        sprite = this.scene.add.image(fire.x, fire.y, "px-fire").setDepth(12).setScale(1.6);
        this.fireSprites.set(fire.id, sprite);
      }
      sprite
        .setTexture(fire.fuel > 30 ? "px-fire" : "px-fire_low")
        .setAlpha(fire.fuel <= 0 ? 0.25 : 1)
        .setDepth(22);
      let glow = this.fireGlows.get(fire.id);
      if (!glow) {
        glow = this.scene.add
          .image(fire.x, fire.y, "warm-glow")
          .setDepth(51)
          .setBlendMode("ADD");
        this.fireGlows.set(fire.id, glow);
      }
      const radius = fireRadiusFromFuel(fire.fuel, state.bonus);
      glow
        .setDisplaySize(radius * 2, radius * 2)
        .setAlpha(fire.fuel <= 0 ? 0 : 0.34);
    }

    // Telegraphs stay shape-coded rings.
    for (const mark of state.telegraphs) {
      g.lineStyle(2, VIEW_COLOURS.telegraph, 0.85);
      g.strokeCircle(mark.x, mark.y, mark.radius);
      g.fillStyle(VIEW_COLOURS.telegraph, 0.13);
      g.fillCircle(mark.x, mark.y, mark.radius);
    }

    // Drops and experience gems.
    let gemIndex = 0;
    for (const gem of state.gems) {
      const image = this.pooled(this.gemPool, gemIndex++, 10);
      image
        .setTexture(gem.kind === "xp" ? "px-xp_gem" : `px-${gem.kind}`)
        .setPosition(gem.x, gem.y)
        .setScale(gem.kind === "xp" ? 0.7 : 0.9)
        .setRotation(0);
    }
    this.hideFrom(this.gemPool, gemIndex);

    // Weapon effects: six weapons, six readable shapes.
    let shotIndex = 0;
    for (const shot of state.shots) {
      if (shot.kind === "slash") {
        g.lineStyle(5, VIEW_COLOURS.slash, 0.85);
        g.beginPath();
        g.arc(shot.x, shot.y, Math.max(10, shot.a), shot.angle - 0.75, shot.angle + 0.75);
        g.strokePath();
        g.lineStyle(2, VIEW_COLOURS.slashEdge, 0.7);
        g.beginPath();
        g.arc(shot.x, shot.y, Math.max(8, shot.a - 6), shot.angle - 0.6, shot.angle + 0.6);
        g.strokePath();
      } else if (shot.kind === "aura") {
        // Holy ground: pale ring with tick marks, not a warm fill.
        g.lineStyle(3, VIEW_COLOURS.aura, 0.65);
        g.strokeCircle(shot.x, shot.y, shot.radius);
        g.lineStyle(2, VIEW_COLOURS.auraTick, 0.5);
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2 + shot.age;
          g.lineBetween(
            shot.x + Math.cos(angle) * (shot.radius - 7),
            shot.y + Math.sin(angle) * (shot.radius - 7),
            shot.x + Math.cos(angle) * shot.radius,
            shot.y + Math.sin(angle) * shot.radius,
          );
        }
      } else if (shot.kind === "boom" || shot.kind === "fire") {
        g.fillStyle(VIEW_COLOURS.fireShot, 0.2);
        g.fillCircle(shot.x, shot.y, shot.radius);
        g.lineStyle(2, VIEW_COLOURS.fireRing, 0.6);
        g.strokeCircle(shot.x, shot.y, shot.radius);
      } else {
        const texture =
          shot.kind === "bolt"
            ? "px-dagger"
            : shot.kind === "shield"
              ? "px-shield"
              : shot.kind === "axe"
                ? "px-axe"
                : shot.kind === "bomb"
                  ? "px-bomb"
                  : "px-enemy_orb";
        const image = this.pooled(this.shotPool, shotIndex++, 30);
        image.setTexture(texture).setPosition(shot.x, shot.y);
        if (shot.kind === "bolt") image.setRotation(shot.angle + Math.PI / 4).setScale(0.9);
        else if (shot.kind === "axe") image.setRotation(shot.age * 14).setScale(1.1);
        else if (shot.kind === "bomb") image.setRotation(shot.age * 6).setScale(1);
        else if (shot.kind === "shield") image.setRotation(0).setScale(1);
        else image.setRotation(0).setScale(Math.max(0.5, shot.radius / 8));
      }
    }
    this.hideFrom(this.shotPool, shotIndex);

    // Enemies and bosses, pooled so 300 alive stays cheap.
    let enemyIndex = 0;
    const alive = new Set<number>();
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      alive.add(enemy.id);
      const image = this.pooled(this.enemyPool, enemyIndex++, 20);
      const previous = this.prevX.get(enemy.id);
      if (previous !== undefined && Math.abs(enemy.x - previous) > 0.01) {
        image.setFlipX(enemy.x < previous);
      }
      this.prevX.set(enemy.id, enemy.x);
      const squash = !this.reducedMotion && enemy.flash > 0 ? 1.12 : 1;
      image
        .setTexture(`px-${enemy.type}`)
        .setPosition(enemy.x, enemy.y)
        .setScale((enemy.size * 3) / 16 * squash, (enemy.size * 3) / 16 / squash);
      if (!this.reducedMotion && enemy.flash > 0) image.setTintFill(VIEW_COLOURS.flash);
      else image.clearTint();
      if (enemy.boss) {
        const width = enemy.size * 2;
        g.fillStyle(VIEW_COLOURS.bossBarBack, 0.85);
        g.fillRect(enemy.x - enemy.size, enemy.y - enemy.size - 16, width, 5);
        g.fillStyle(VIEW_COLOURS.bossBar, 1);
        g.fillRect(
          enemy.x - enemy.size,
          enemy.y - enemy.size - 16,
          width * Math.max(0, enemy.hp / enemy.maxHp),
          5,
        );
      }
    }
    this.hideFrom(this.enemyPool, enemyIndex);
    if (this.prevX.size > alive.size + 64) {
      for (const id of this.prevX.keys()) if (!alive.has(id)) this.prevX.delete(id);
    }

    // Hero with lantern; flash on hurt unless reduced motion.
    const { hero } = state;
    this.lanternGlow.setPosition(hero.x, hero.y).setVisible(state.status !== "dead");
    this.heroSprite
      .setPosition(hero.x, hero.y)
      .setScale(1.35)
      .setFlipX(hero.dirX < 0)
      .setVisible(state.status !== "dead");
    if (!this.reducedMotion && nowMs < this.heroFlashUntil) this.heroSprite.setTintFill(VIEW_COLOURS.flash);
    else this.heroSprite.clearTint();

    // Floaters rise and fade; puffs expand and fade.
    for (const floater of this.floaters) {
      const age = nowMs - floater.born;
      if (age >= floater.life) {
        floater.text.setVisible(false);
        continue;
      }
      const share = age / floater.life;
      floater.text
        .setPosition(floater.x, floater.y - share * 26)
        .setAlpha(1 - share * share)
        .setVisible(true);
    }
    for (const puff of this.puffs) {
      const age = nowMs - puff.born;
      if (age >= puff.life || this.reducedMotion) {
        puff.image.setVisible(false);
        continue;
      }
      const share = age / puff.life;
      puff.image.setAlpha(0.85 * (1 - share)).setScale(puff.image.scaleX + 0.03);
    }

    this.drawDarkness(state);
  }

  /** Darkness outside fire light; the hero's lantern cuts a small hole. */
  private drawDarkness(state: PastState): void {
    const camera = this.scene.cameras.main;
    const rt = this.darkness;
    if (rt.width !== this.scene.scale.width || rt.height !== this.scene.scale.height) {
      rt.resize(this.scene.scale.width, this.scene.scale.height);
    }
    rt.clear();
    rt.fill(VIEW_COLOURS.darkness, 0.78, 0, 0, rt.width, rt.height);
    const erase = (worldX: number, worldY: number, radiusWorld: number): void => {
      const screenX = (worldX - camera.worldView.x) * camera.zoom;
      const screenY = (worldY - camera.worldView.y) * camera.zoom;
      const diameter = radiusWorld * 2 * camera.zoom;
      if (screenX < -diameter || screenY < -diameter) return;
      if (screenX > rt.width + diameter || screenY > rt.height + diameter) return;
      this.lightHole.setDisplaySize(diameter, diameter);
      rt.erase(this.lightHole, screenX, screenY);
    };
    // Light numbers live in sim data; import lazily through state fires.
    for (const fire of state.fires) {
      if (fire.fuel <= 0) continue;
      erase(fire.x, fire.y, fireRadiusFromFuel(fire.fuel, state.bonus));
    }
    erase(state.hero.x, state.hero.y, 64);
  }
}

/** Fire light radius from the same light data and bonus the sim uses. */
function fireRadiusFromFuel(fuel: number, bonus: Bonus): number {
  return fireRadius(pastContent.light, { id: "", x: 0, y: 0, fuel }, bonus);
}
