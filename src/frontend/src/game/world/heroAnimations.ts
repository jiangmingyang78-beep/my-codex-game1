import heroSpritesJson from "@/data/heroSprites.json";
import Phaser from "phaser";
import { registerHeroLighting } from "../textures/heroLighting";
import { TEX, diffuseWithNormal, originOf } from "../textures/registerTextures";

type HeroAnimName = "idle" | "walk" | "attack" | "dash" | "hurt" | "dead";

interface HeroAnimRange {
  start: number;
  end: number;
  frameRate: number;
  repeat: number;
}

interface HeroSpriteSpec {
  file: string;
  normalFile?: string;
  emissiveFile?: string;
  emissiveTorch?: boolean;
  enabled: boolean;
  frameWidth: number;
  frameHeight: number;
  originX: number;
  originY: number;
  anims: Record<HeroAnimName, HeroAnimRange>;
}

export type HeroVisual =
  | Readonly<{
      kind: "sheet";
      textureKey: string;
      originX: number;
      originY: number;
      animPrefix: string;
      emissiveKey: string | null;
      emissiveTorch: boolean;
    }>
  | Readonly<{
      kind: "static";
      textureKey: string;
      originX: number;
      originY: number;
    }>;

export interface HeroAnimSignals {
  dead: boolean;
  hurt: boolean;
  dashing: boolean;
  attacking: boolean;
  moving: boolean;
  facingX: number;
}

const HERO_SPRITES = heroSpritesJson as Record<string, HeroSpriteSpec>;
const ANIM_NAMES: readonly HeroAnimName[] = [
  "idle",
  "walk",
  "attack",
  "dash",
  "hurt",
  "dead",
];

/** Tracks keys whose spritesheet failed to load so fallback triggers without retry spam. */
const failedSheets = new Set<string>();

const sheetKeyOf = (heroId: string): string => `hero_sheet:${heroId}`;
const emissiveKeyOf = (heroId: string): string => `hero_emissive:${heroId}`;
const animPrefixOf = (heroId: string): string => `hero_anim:${heroId}`;
const stockAnimKeys = new Map<string, Record<HeroAnimName, string>>();
for (const [id, spec] of Object.entries(HERO_SPRITES)) {
  if (!spec.enabled) continue;
  stockAnimKeys.set(
    id,
    Object.fromEntries(
      ANIM_NAMES.map((anim) => [anim, `hero_anim:${id}:${anim}`]),
    ) as Record<HeroAnimName, string>,
  );
}
const animKeyOf = (heroId: string, anim: HeroAnimName): string =>
  stockAnimKeys.get(heroId)?.[anim] ?? `hero_anim:${heroId}:${anim}`;

function hasLoadedSheet(
  scene: Phaser.Scene,
  heroId: string,
  spec: HeroSpriteSpec | undefined,
): spec is HeroSpriteSpec {
  if (!spec?.enabled) return false;
  const key = sheetKeyOf(heroId);
  if (failedSheets.has(key) || !scene.textures.exists(key)) return false;
  const tex = scene.textures.get(key);
  return Boolean(tex && tex.key !== "__MISSING" && tex.frameTotal > 1);
}

/** Queues enabled hero spritesheets into Phaser's loader, skipping already cached sheets. */
export function preloadHeroSpritesheets(scene: Phaser.Scene): void {
  const queued: Phaser.Loader.FileTypes.SpriteSheetFile[] = [];
  for (const [heroId, spec] of Object.entries(HERO_SPRITES)) {
    if (!spec.enabled) continue;
    const key = sheetKeyOf(heroId);
    if (failedSheets.has(key) || scene.textures.exists(key)) continue;
    const baseUrl = `${import.meta.env.BASE_URL}assets/sprites/heroes/`;
    const frameConfig = {
      frameWidth: spec.frameWidth,
      frameHeight: spec.frameHeight,
    };
    // Phaser's LoaderPlugin shorthand has a narrower URL type than this file class.
    const sheet = new Phaser.Loader.FileTypes.SpriteSheetFile(
      scene.load,
      key,
      diffuseWithNormal(
        scene,
        baseUrl + spec.file,
        spec.normalFile ? baseUrl + spec.normalFile : undefined,
      ),
      frameConfig,
    );
    scene.load.addFile(sheet);
    queued.push(sheet);
    if (spec.emissiveFile) {
      scene.load.spritesheet(
        emissiveKeyOf(heroId),
        baseUrl + spec.emissiveFile,
        frameConfig,
      );
    }
  }
  if (queued.length === 0) return;
  scene.load.once(Phaser.Loader.Events.POST_PROCESS, () => {
    for (const { key, data, config } of queued) {
      if (scene.textures.exists(key)) continue;
      // A failed linked normal keeps the pair out of the cache. Save the loaded diffuse.
      if (data instanceof HTMLImageElement && data.naturalWidth > 0) {
        scene.textures.addSpriteSheet(key, data, config);
        continue;
      }
      failedSheets.add(key);
      console.warn(`[heroAnimations] Using procedural art for ${key}.`);
    }
  });
}

/** Idempotently registers animations and enforces NEAREST pixel filtering on loaded sheets. */
export function registerHeroAnimations(scene: Phaser.Scene): void {
  registerHeroLighting(scene);
  for (const [heroId, spec] of Object.entries(HERO_SPRITES)) {
    if (!hasLoadedSheet(scene, heroId, spec)) continue;
    const sheetKey = sheetKeyOf(heroId);
    const sheet = scene.textures.get(sheetKey);
    sheet.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const emissiveKey = emissiveKeyOf(heroId);
    if (spec.emissiveFile && scene.textures.exists(emissiveKey)) {
      scene.textures
        .get(emissiveKey)
        .setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    for (const animName of ANIM_NAMES) {
      const key = animKeyOf(heroId, animName);
      if (scene.anims.exists(key)) continue;
      const cfg = spec.anims[animName];
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(sheetKey, {
          start: cfg.start,
          end: cfg.end,
        }),
        frameRate: cfg.frameRate,
        repeat: cfg.repeat,
      });
    }
  }
}

// The descriptors are values, not scene-owned objects. Check artwork availability each call
// so the cached static descriptor never prevents a newly loaded sheet from appearing.
const sheetVisuals = new Map<string, Extract<HeroVisual, { kind: "sheet" }>>();
let staticVisual: HeroVisual | undefined;

/** Resolves either the loaded multi-frame spritesheet or the procedural static fallback. */
export function resolveHeroVisual(
  scene: Phaser.Scene,
  heroId: string,
): HeroVisual {
  const spec = HERO_SPRITES[heroId];
  if (hasLoadedSheet(scene, heroId, spec)) {
    const emissiveKey = emissiveKeyOf(heroId);
    const resolvedEmissiveKey =
      spec.emissiveFile && scene.textures.exists(emissiveKey)
        ? emissiveKey
        : null;
    let visual = sheetVisuals.get(heroId);
    if (!visual || visual.emissiveKey !== resolvedEmissiveKey) {
      visual = {
        kind: "sheet",
        textureKey: sheetKeyOf(heroId),
        originX: spec.originX,
        originY: spec.originY,
        animPrefix: animPrefixOf(heroId),
        emissiveKey: resolvedEmissiveKey,
        emissiveTorch: spec.emissiveTorch === true,
      };
      sheetVisuals.set(heroId, visual);
    }
    return visual;
  }
  const textureKey = TEX.heroById(heroId);
  const origin = originOf(textureKey);
  if (
    !staticVisual ||
    staticVisual.textureKey !== textureKey ||
    staticVisual.originX !== origin.x ||
    staticVisual.originY !== origin.y
  ) {
    staticVisual = {
      kind: "static",
      textureKey,
      originX: origin.x,
      originY: origin.y,
    };
  }
  return staticVisual;
}

/** Drives the presentation-only hero animation state machine without restarting active clips. */
export function syncHeroAnimation(
  sprite: Phaser.GameObjects.Sprite,
  heroId: string,
  signals: HeroAnimSignals,
): void {
  if (Math.abs(signals.facingX) > 0.05) {
    sprite.setFlipX(signals.facingX < 0);
  }
  const next: HeroAnimName = signals.dead
    ? "dead"
    : signals.hurt
      ? "hurt"
      : signals.dashing
        ? "dash"
        : signals.attacking
          ? "attack"
          : signals.moving
            ? "walk"
            : "idle";
  const targetKey = animKeyOf(heroId, next);
  if (
    sprite.anims.currentAnim?.key === targetKey ||
    !sprite.scene.anims.exists(targetKey)
  )
    return;
  sprite.play(targetKey, true);
}
