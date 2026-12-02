import lamp from "@/assets/adventure/old-mill-lamp.png";
import { oldMillLamp as config } from "@/data/adventureLandmarks.json";
import { MILL_BUILDING } from "@/systems/world/worldLayout";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";

export function preloadOldMillLamp(scene: Phaser.Scene): void {
  scene.load.image(config.key, lamp);
}

export function addOldMillLamp(scene: Phaser.Scene, world: World): void {
  const { tileSize, heightTiles } = world;
  // Shoulder of the path two tiles west of the building entrance.
  const x = (MILL_BUILDING.x0 + config.millOffsetTilesX) * tileSize;
  const y = config.tileY * tileSize + config.offsetPixelsY;
  scene.add
    .image(x, y, config.key)
    .setOrigin(config.anchorX / config.width, config.anchorY / config.height)
    .setDepth(entityDepthAt(y, heightTiles * tileSize));
}
