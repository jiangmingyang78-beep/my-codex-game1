import sheet from "@/assets/vfx/short-cut.png";
import Phaser from "phaser";

const KEY = "adventure-short-cut";
const FRAME = 48;
const COUNT = 5;
const ART_RADIUS = 22;

export function preloadShortSlash(scene: Phaser.Scene): void {
  scene.load.spritesheet(KEY, sheet, { frameWidth: FRAME, frameHeight: FRAME });
}

/** A sprite substitution for the existing slash timer and facing. */
export function createShortSlashSprite(scene: Phaser.Scene, depth: number) {
  if (!scene.textures.exists(KEY)) return undefined;
  const image = scene.add.image(0, 0, KEY, 0).setDepth(depth).setVisible(false);
  image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return {
    draw(
      x: number,
      y: number,
      facing: number,
      radius: number,
      progress: number,
    ) {
      if (progress >= 1) {
        image.setVisible(false);
        return;
      }
      image
        .setFrame(Math.floor(progress * COUNT))
        .setOrigin(0.5)
        .setPosition(x, y)
        .setRotation(facing)
        .setScale(radius / ART_RADIUS)
        .setVisible(true);
    },
    destroy: () => image.destroy(),
  };
}
