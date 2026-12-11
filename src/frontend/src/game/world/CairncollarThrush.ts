import type { RunState } from "@/core/types";
import art from "@/data/adventureCairncollarThrush.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["cairncollar-thrush:watch", "cairncollar-thrush:peck"] as const;

export function createCairncollarThrush(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.shelf;
  const { tileSize, tiles, widthTiles, heightTiles } = world;
  const i = ty * widthTiles + tx;
  if (tiles[i] !== TILE.snow || tiles[i - widthTiles] !== TILE.wall)
    return null;
  for (const [index, key] of poses.entries()) {
    if (scene.textures.exists(key)) continue;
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
  const y = (ty + 0.875) * tileSize;
  const bird = scene.add
    .image((tx + 0.5) * tileSize, y, poses[0])
    .setOrigin(0.5, 1)
    .setName(art.name)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "weather" | "phase" | "elapsedSec">,
    ) {
      const shown =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (bird.visible !== shown) bird.setVisible(shown);
      if (!shown || reducedMotion) return;
      const beat = state.elapsedSec % 5;
      const peck = (beat >= 1 && beat < 1.48) || (beat >= 1.68 && beat < 2.16);
      const key = peck ? poses[1] : poses[0];
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
