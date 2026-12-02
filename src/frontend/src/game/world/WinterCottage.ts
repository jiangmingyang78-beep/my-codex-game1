import winterCottage from "@/assets/adventure/winter-cottage.png";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { RENDER_DEPTH, entityDepthAt } from "../renderDepth";

const TEXTURE = "adventure-winter-cottage";
// Pixel Buildings, Gable-front cottage, winter southeast view. Native 80 × 76 frame.
const ANCHOR_X = 40 / 80;
const ANCHOR_Y = 53 / 76;

export function preloadWinterCottage(scene: Phaser.Scene): void {
  scene.load.image(TEXTURE, winterCottage);
}

export function addWinterCottage(scene: Phaser.Scene, world: World) {
  const { campfire, tileSize, heightTiles } = world;
  const x = campfire.x;
  const y = campfire.y - 4 * tileSize;
  const image = scene.add
    .image(x, y, TEXTURE)
    .setOrigin(ANCHOR_X, ANCHOR_Y)
    .setDepth(entityDepthAt(y, heightTiles * tileSize));
  const bounds = image.getBounds();

  // Within the roof's bounds, let its opaque pixels cover the body's emissive layer too.
  return (hero: Phaser.GameObjects.Sprite): number => {
    const left = hero.x - hero.originX * hero.displayWidth;
    const top = hero.y - hero.originY * hero.displayHeight;
    return hero.depth < image.depth &&
      left < bounds.right &&
      left + hero.displayWidth > bounds.left &&
      top < bounds.bottom &&
      top + hero.displayHeight > bounds.top
      ? hero.depth + 0.25
      : RENDER_DEPTH.heroFlame;
  };
}
