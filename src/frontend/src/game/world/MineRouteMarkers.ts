import banner from "@/assets/adventure/mine-return-banner.png";
import sign from "@/assets/adventure/mine-route-sign.png";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";

const markers = [
  // Ice Gorge west gate shoulder and the rock face across from its side fork.
  { key: "mine-route-sign", url: sign, x: 134.5, y: 23 },
  { key: "mine-return-banner", url: banner, x: 152.5, y: 21 },
] as const;

export function preloadMineRouteMarkers(scene: Phaser.Scene): void {
  for (const { key, url } of markers) scene.load.image(key, url);
}

export function addMineRouteMarkers(scene: Phaser.Scene, world: World): void {
  const size = world.tileSize;
  for (const { key, x, y } of markers) {
    scene.add
      .image(x * size, y * size, key)
      .setOrigin(0.5, 1)
      .setDepth(entityDepthAt(y * size, world.heightTiles * size));
  }
}
