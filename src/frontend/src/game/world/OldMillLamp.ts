import lamp from "@/assets/adventure/old-mill-lamp.png";
import { MILL_BUILDING } from "@/systems/world/worldLayout";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";

const TEXTURE = "adventure-old-mill-lamp";

export function preloadOldMillLamp(scene: Phaser.Scene): void {
  scene.load.image(TEXTURE, lamp);
}

export function addOldMillLamp(scene: Phaser.Scene, world: World): void {
  const { tileSize, heightTiles } = world;
  // Shoulder of the path two tiles west of the building entrance.
  const x = (MILL_BUILDING.x0 - 1.5) * tileSize;
  const y = 24 * tileSize - 1;
  scene.add
    .image(x, y, TEXTURE)
    .setOrigin(32 / 64, 58 / 64)
    .setDepth(entityDepthAt(y, heightTiles * tileSize));
}
