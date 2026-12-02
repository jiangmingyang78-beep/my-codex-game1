import winterCottage from "@/assets/adventure/winter-cottage.png";
import { winterCottage as config } from "@/data/adventureLandmarks.json";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { RENDER_DEPTH, entityDepthAt } from "../renderDepth";

export function preloadWinterCottage(scene: Phaser.Scene): void {
  scene.load.image(config.key, winterCottage);
}

export function addWinterCottage(scene: Phaser.Scene, world: World) {
  const { campfire, tileSize, heightTiles } = world;
  const x = campfire.x;
  const y = campfire.y + config.campfireOffsetTilesY * tileSize;
  const image = scene.add
    .image(x, y, config.key)
    .setOrigin(config.anchorX / config.width, config.anchorY / config.height)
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
      ? hero.depth + config.occludedFlameDepthOffset
      : RENDER_DEPTH.heroFlame;
  };
}
