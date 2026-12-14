import type { RunState } from "@/core/types";
import art from "@/data/adventureEmbercrestCrossbill.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = [
  "embercrest-crossbill:look",
  "embercrest-crossbill:feed",
] as const;

export function createEmbercrestCrossbill(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [treeX, ty] = art.perchTree;
  const row = ty * world.widthTiles;
  if (
    world.tiles[row + treeX] !== TILE.tree ||
    world.tiles[row + treeX + 1] !== TILE.snow
  ) {
    return null;
  }

  for (const [index, key] of frames.entries()) {
    if (!scene.textures.exists(key)) {
      registerCanvasTexture(
        scene,
        key,
        gen.generate({
          key,
          pattern: art.frames[index].join("\n"),
          palette: art.palette,
          refine: false,
        }),
      );
    }
  }

  const x = (treeX + 1.5) * world.tileSize + 2;
  const y = (ty + 0.5) * world.tileSize;
  const sprite = scene.add
    .image(x, y, frames[0])
    .setName(art.name)
    .setDepth(entityDepthAt(y + 5, world.heightTiles * world.tileSize))
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible || reducedMotion) return;
      const beat = state.elapsedSec % 4;
      const pose = beat >= 1.6 && beat < 2.7 ? frames[1] : frames[0];
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
