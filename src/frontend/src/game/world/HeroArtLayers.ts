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

/** Keeps optional hero art layers in lockstep with the body sprite's animation. */
export class HeroArtLayers {
  private emissiveKey: string | null = null;
  private emissive?: Phaser.GameObjects.Image;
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
    this.emissive
      ?.setFrame(frame)
      .setPosition(hero.x, hero.y)
      .setOrigin(hero.originX, hero.originY)
      .setScale(hero.scaleX, hero.scaleY)
      .setFlip(hero.flipX, hero.flipY)
      .setAlpha(hero.alpha)
      .setVisible(hero.visible && (!torchFlame || burning));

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
}
