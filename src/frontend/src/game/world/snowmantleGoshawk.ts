import type { RunState } from "@/core/types";
import perch from "@/data/adventureSnowmantleGoshawk.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

export function createSnowmantleGoshawk(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = perch.tile;
  const { widthTiles, heightTiles, tileSize } = world;
  if (world.tiles[ty * widthTiles + tx] !== TILE.snow) return null;

  const watch = "snowmantle-goshawk:watch";
  const scan = "snowmantle-goshawk:scan";
  for (const [key, frame] of [
    [watch, perch.watch],
    [scan, perch.scan],
  ] as const) {
    if (scene.textures.exists(key)) continue;
    registerCanvasTexture(
      scene,
      key,
      gen.generate({
        key,
        pattern: frame.join("\n"),
        palette: perch.palette,
        refine: false,
      }),
    );
  }

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.75) * tileSize;
  const sprite = scene.add
    .image(x, y, watch)
    .setName(perch.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);
  const motion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

  return {
    sync(state: RunState) {
      const visible =
        state.regionId === perch.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;

      const key = !motion.matches && state.elapsedSec % 4 > 2.9 ? scan : watch;
      if (sprite.texture.key !== key) sprite.setTexture(key);
    },
    destroy: () => sprite.destroy(),
  };
}
