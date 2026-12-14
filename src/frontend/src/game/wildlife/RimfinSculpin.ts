import type { RunState } from "@/core/types";
import art from "@/data/adventureRimfinSculpin.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = ["rimfin-sculpin:rest", "rimfin-sculpin:flare"] as const;

export function createRimfinSculpin(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.pool;
  const { tileSize, tiles, widthTiles } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.ice || tiles[cell - 1] !== TILE.ice) return null;

  for (const [i, key] of frames.entries()) {
    if (scene.textures.exists(key)) continue;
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
  const y = (ty + 0.5) * tileSize;
  const fish = scene.add
    .image(x, y, frames[0])
    .setName(art.name)
    .setDepth((RENDER_DEPTH.terrain.ice + RENDER_DEPTH.footprints) / 2)
    .setAlpha(0.86)
    .setVisible(false);
  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === "frozen_brook" &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (fish.visible !== visible) fish.setVisible(visible);
      if (!visible) return;
      // Sculpin stay on the stream bed; only the near fin opens briefly.
      const flare = !reducedMotion && state.elapsedSec % 4 < 0.7;
      const key = frames[flare ? 1 : 0];
      if (fish.texture.key !== key) fish.setTexture(key);
    },
    destroy: () => fish.destroy(),
  };
}
