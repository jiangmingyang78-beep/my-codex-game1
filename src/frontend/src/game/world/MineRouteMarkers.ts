import banner from "@/assets/adventure/mine-return-banner.png";
import sign from "@/assets/adventure/mine-route-sign.png";
import { mineRouteMarkers } from "@/data/adventureLandmarks.json";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";

const { placements, originX, originY } = mineRouteMarkers;

const textures: Readonly<Record<string, string>> = {
  "mine-route-sign": sign,
  "mine-return-banner": banner,
};

export function preloadMineRouteMarkers(scene: Phaser.Scene): void {
  for (const { key } of placements) scene.load.image(key, textures[key]);
}

export function addMineRouteMarkers(scene: Phaser.Scene, world: World): void {
  const size = world.tileSize;
  for (const { key, tileX, tileY } of placements) {
    const y = tileY * size;
    scene.add
      .image(tileX * size, y, key)
      .setOrigin(originX, originY)
      .setDepth(entityDepthAt(y, world.heightTiles * size));
  }
}
