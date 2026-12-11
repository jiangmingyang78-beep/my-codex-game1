import type { RunState } from "@/core/types";
import art from "@/data/adventureAmberfanHoopoe.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["amberfan-hoopoe:rest", "amberfan-hoopoe:crest"] as const;

export function createAmberfanHoopoe(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  if (tiles[ty * widthTiles + tx] !== TILE.floor) return null;
  for (const [i, key] of poses.entries()) {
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
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.75) * tileSize;
  const bird = scene.add
    .image(x, y, poses[0])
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
      const key = poses[Number(!motion?.matches && beat >= 1 && beat < 2.2)];
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
