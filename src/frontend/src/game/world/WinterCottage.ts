import banner from "@/assets/adventure/mine-return-banner.png";
import sign from "@/assets/adventure/mine-route-sign.png";
import lamp from "@/assets/adventure/old-mill-lamp.png";
import winterCottage from "@/assets/adventure/winter-cottage.png";
import {
  winterCottage as cottage,
  mineRouteMarkers,
  oldMillLamp,
} from "@/data/adventureLandmarks.json";
import { MILL_BUILDING } from "@/systems/world/worldLayout";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { RENDER_DEPTH, entityDepthAt } from "../renderDepth";

const markerTextures: Readonly<Record<string, string>> = {
  "mine-route-sign": sign,
  "mine-return-banner": banner,
};

export function preloadWinterCottage(scene: Phaser.Scene): void {
  scene.load.image(cottage.key, winterCottage);
}

export function addWinterCottage(scene: Phaser.Scene, world: World) {
  const { campfire, tileSize, heightTiles } = world;
  const x = campfire.x;
  const y = campfire.y + cottage.campfireOffsetTilesY * tileSize;
  const image = scene.add
    .image(x, y, cottage.key)
    .setOrigin(
      cottage.anchorX / cottage.width,
      cottage.anchorY / cottage.height,
    )
    .setDepth(entityDepthAt(y, heightTiles * tileSize));
  const bounds = image.getBounds();

  return (hero: Phaser.GameObjects.Sprite): number => {
    const left = hero.x - hero.originX * hero.displayWidth;
    const top = hero.y - hero.originY * hero.displayHeight;
    return hero.depth < image.depth &&
      left < bounds.right &&
      left + hero.displayWidth > bounds.left &&
      top < bounds.bottom &&
      top + hero.displayHeight > bounds.top
      ? hero.depth + cottage.occludedFlameDepthOffset
      : RENDER_DEPTH.heroFlame;
  };
}

export function preloadOldMillLamp(scene: Phaser.Scene): void {
  scene.load.image(oldMillLamp.key, lamp);
}

export function addOldMillLamp(scene: Phaser.Scene, world: World): void {
  const { tileSize, heightTiles } = world;
  const x = (MILL_BUILDING.x0 + oldMillLamp.millOffsetTilesX) * tileSize;
  const y = oldMillLamp.tileY * tileSize + oldMillLamp.offsetPixelsY;
  scene.add
    .image(x, y, oldMillLamp.key)
    .setOrigin(
      oldMillLamp.anchorX / oldMillLamp.width,
      oldMillLamp.anchorY / oldMillLamp.height,
    )
    .setDepth(entityDepthAt(y, heightTiles * tileSize));
}

export function preloadMineRouteMarkers(scene: Phaser.Scene): void {
  for (const { key } of mineRouteMarkers.placements)
    scene.load.image(key, markerTextures[key]);
}

export function addMineRouteMarkers(scene: Phaser.Scene, world: World): void {
  const size = world.tileSize;
  for (const { key, tileX, tileY } of mineRouteMarkers.placements) {
    const y = tileY * size;
    scene.add
      .image(tileX * size, y, key)
      .setOrigin(mineRouteMarkers.originX, mineRouteMarkers.originY)
      .setDepth(entityDepthAt(y, world.heightTiles * size));
  }
}
