import type { World } from "@/systems";
import type Phaser from "phaser";
import { REGISTRY } from "../config";
import { TEX, registerWorldTexture } from "./registerTextures";
import { TERRAIN_TEXTURE } from "./terrainTextures";
import { type TileArt, bakeWorldCanvas } from "./worldTexture";

/** Prepare the ground before any scene attaches it. Work stops with scene updates. */
export function prepareWorldTexture(scene: Phaser.Scene, world: World) {
  const key = world.textureKey ?? TEX.world;
  if (scene.textures.exists(key)) return;
  const snowTexture = scene.textures.get(TERRAIN_TEXTURE.snowVariants);
  const snow = snowTexture.getSourceImage();
  if (!(snow instanceof HTMLCanvasElement))
    throw new Error("Missing baked snow base.");
  const art = scene.registry.get(REGISTRY.textureGenerator) as TileArt;
  const bake = bakeWorldCanvas(
    world,
    art,
    snowTexture.dataSource.length ? null : snow,
  );

  return new Promise<boolean>((resolve, reject) => {
    function stop() {
      scene.events.off("update", advance);
      scene.events.off("shutdown", cancel);
    }
    function cancel() {
      stop();
      resolve(false);
    }
    function advance() {
      const deadline = performance.now() + 8;
      try {
        do {
          const result = bake.next();
          if (!result.done) continue;
          registerWorldTexture(scene, result.value, key);
          stop();
          resolve(true);
          return;
        } while (performance.now() + 0.5 < deadline);
      } catch (error) {
        stop();
        reject(error);
      }
    }
    scene.events.on("update", advance);
    scene.events.once("shutdown", cancel);
  });
}
