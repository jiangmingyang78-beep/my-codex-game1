import type { RunState } from "@/core/types";
import art from "@/data/adventureRimecollarJackdaw.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = ["rimecollar-jackdaw:perch", "rimecollar-jackdaw:look"] as const;

export function createRimecollarJackdaw(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.beam;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  const beam = ty * widthTiles + tx;
  if (tiles[beam] !== TILE.wall || tiles[beam + widthTiles] !== TILE.floor)
    return null;

  for (const [i, key] of frames.entries()) {
    if (!scene.textures.exists(key))
      registerCanvasTexture(
        scene,
        key,
        gen.generate({
          key,
          pattern: art.frames[i].join("\n"),
          palette: art.palette,
          refine: false,
        }),
      );
  }

  const y = (ty + 0.85) * tileSize;
  const bird = scene.add
    .image((tx + 0.5) * tileSize, y, frames[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible) return;
      const beat = state.elapsedSec % 5;
      const key = frames[Number(!motion?.matches && beat >= 0.75 && beat < 2)];
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
