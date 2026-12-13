import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";

type FlameAnchor = { x: number; y: number };

/** Read each frame's brightest flame pixel once, so the light follows the same art as the flame. */
function readFlameAnchors(texture: Phaser.Textures.Texture) {
  const anchors = new Map<string, FlameAnchor>();
  const source = texture.getSourceImage();
  if (!(source instanceof HTMLImageElement)) return anchors;
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return anchors;
  ctx.drawImage(source, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  for (const name of texture.getFrameNames()) {
    const { cutX, cutY, cutWidth, cutHeight } = texture.get(name);
    let brightest = 0;
    for (let y = 0; y < cutHeight; y++) {
      for (let x = 0; x < cutWidth; x++) {
        const i = ((cutY + y) * canvas.width + cutX + x) * 4;
        if (!data[i + 3]) continue;
        const brightness = data[i] + data[i + 1] + data[i + 2];
        if (brightness > brightest) {
          brightest = brightness;
          anchors.set(name, { x: x + 0.5, y: y + 0.5 });
        }
      }
    }
  }
  return anchors;
}

const OUTLINE_OFFSETS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

/** Keeps optional hero art layers in lockstep with the body sprite's animation. */
export class HeroArtLayers {
  private emissiveKey: string | null = null;
  private emissive?: Phaser.GameObjects.Image;
  private readonly outline: Phaser.GameObjects.Image[] = [];
  private anchors = new Map<string, FlameAnchor>();
  readonly torchOrigin = { x: 0, y: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hero: Phaser.GameObjects.Sprite,
    private readonly trackTorch: boolean,
    private readonly flameDepth?: (hero: Phaser.GameObjects.Sprite) => number,
  ) {}

  private bindEmissive(key: string | null, torchFlame: boolean): void {
    const { scene, hero } = this;
    this.emissiveKey = key;
    this.emissive?.destroy();
    this.emissive = key
      ? scene.add
          .image(0, 0, key, hero.frame.name)
          .setDepth(RENDER_DEPTH.heroFlame)
      : undefined;
    this.anchors.clear();
    if (this.emissive && this.trackTorch && torchFlame)
      this.anchors = readFlameAnchors(this.emissive.texture);
  }

  sync(
    emissiveKey: string | null,
    torchFlame: boolean,
    burning: boolean,
  ): void {
    const { hero } = this;
    if (this.emissiveKey !== emissiveKey)
      this.bindEmissive(emissiveKey, torchFlame);
    const frame = hero.frame.name;
    const { emissive } = this;
    if (emissive) {
      if (emissive.frame.name !== frame) emissive.setFrame(frame);
      if (!Object.is(emissive.x, hero.x) || !Object.is(emissive.y, hero.y))
        emissive.setPosition(hero.x, hero.y);
      if (
        !Object.is(emissive.originX, hero.originX) ||
        !Object.is(emissive.originY, hero.originY)
      )
        emissive.setOrigin(hero.originX, hero.originY);
      if (
        !Object.is(emissive.scaleX, hero.scaleX) ||
        !Object.is(emissive.scaleY, hero.scaleY)
      )
        emissive.setScale(hero.scaleX, hero.scaleY);
      if (emissive.flipX !== hero.flipX || emissive.flipY !== hero.flipY)
        emissive.setFlip(hero.flipX, hero.flipY);
      if (!Object.is(emissive.alpha, hero.alpha)) emissive.setAlpha(hero.alpha);
      const visible = hero.visible && (!torchFlame || burning);
      if (emissive.visible !== visible) emissive.setVisible(visible);
    }

    if (this.emissive && this.flameDepth) {
      const depth = this.flameDepth(hero);
      if (this.emissive.depth !== depth) this.emissive.setDepth(depth);
    }
    if (!this.trackTorch) return;
    const anchor = this.anchors.get(String(frame));
    const x = anchor
      ? (hero.flipX ? hero.width - anchor.x : anchor.x) - hero.displayOriginX
      : 0;
    const y = anchor
      ? (hero.flipY ? hero.height - anchor.y : anchor.y) - hero.displayOriginY
      : -12;
    this.torchOrigin.x = hero.x + x * hero.scaleX;
    this.torchOrigin.y = hero.y + y * hero.scaleY;
  }

  /** Renders crisp 1px platinum/vermilion sovereign aura around the hero during deep ink stages. */
  syncInkSovereignty(
    inkStage: number,
    inverted: boolean,
    timeSec: number,
  ): void {
    const { hero, scene, outline } = this;
    if (inkStage < 3 || !hero.visible) {
      for (const img of outline) if (img.visible) img.setVisible(false);
      return;
    }
    if (!outline.length) {
      for (let i = 0; i < OUTLINE_OFFSETS.length; i++) {
        outline.push(scene.add.image(0, 0, hero.texture.key, hero.frame.name));
      }
    }
    const breathe = 0.5 + 0.5 * Math.sin(timeSec * 3.4);
    const alpha =
      inkStage >= 4 ? (0.68 + 0.26 * breathe) * hero.alpha : 0.38 * hero.alpha;
    const tint = inverted || breathe > 0.65 ? 0xf22e1f : 0xfaf4e6;
    const depth = hero.depth - 0.001;
    const texKey = hero.texture.key;
    const frameName = hero.frame.name;
    for (let i = 0; i < OUTLINE_OFFSETS.length; i++) {
      const img = outline[i];
      const [ox, oy] = OUTLINE_OFFSETS[i];
      if (img.texture.key !== texKey) img.setTexture(texKey, frameName);
      else if (img.frame.name !== frameName) img.setFrame(frameName);
      img
        .setPosition(hero.x + ox, hero.y + oy)
        .setOrigin(hero.originX, hero.originY)
        .setScale(hero.scaleX, hero.scaleY)
        .setFlip(hero.flipX, hero.flipY);
      if (img.depth !== depth) img.setDepth(depth);
      img.setTintFill(tint).setAlpha(alpha).setVisible(true);
    }
  }
}
