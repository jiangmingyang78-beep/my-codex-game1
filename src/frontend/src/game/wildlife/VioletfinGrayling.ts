import type { RunState } from "@/core/types";
import art from "@/data/adventureVioletfinGrayling.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = ["violetfin-grayling:hold", "violetfin-grayling:stroke"];

export function createVioletfinGrayling(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.pool;
  const { widthTiles, tileSize, tiles } = world;
  const middle = ty * widthTiles + tx;
  if (tiles[middle - 1] !== TILE.ice || tiles[middle] !== TILE.ice) return null;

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
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const fish = scene.add
    .image(x, y, frames[0])
    .setName(art.name)
    .setDepth((RENDER_DEPTH.terrain.ice + RENDER_DEPTH.footprints) / 2)
    .setAlpha(0.83)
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
      if (fish.visible !== visible) fish.setVisible(visible);
      if (!visible) return;

      // Facing upstream, flick the tail and move forward before drifting back.
      const beat = motion?.matches ? 0 : state.elapsedSec % 5;
      const stroke = beat >= 2.7 && beat < 3.1;
      const advance =
        beat < 2.7 ? 0 : Math.min((beat - 2.7) * 10, (5 - beat) * 2.5);
      fish.x = x - Math.round(advance);
      const key = frames[stroke ? 1 : 0];
      if (fish.texture.key !== key) fish.setTexture(key);
    },
    destroy: () => fish.destroy(),
  };
}
