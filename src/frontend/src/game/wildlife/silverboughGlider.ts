import type { RunState } from "@/core/types";
import art from "@/data/adventureSilverboughGlider.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const perch = "silverbough-glider:perch";
const glide = "silverbough-glider:glide";

export function createSilverboughGlider(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const { widthTiles, heightTiles, tiles, tileSize } = world;
  if (art.trees.some(([tx, ty]) => tiles[ty * widthTiles + tx] !== TILE.tree))
    return null;
  for (const [i, key] of [perch, glide].entries()) {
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

  const [[startTileX, startTileY], [endTileX, endTileY]] = art.trees;
  const startX = (startTileX + 0.78) * tileSize;
  const startY = startTileY * tileSize + 6;
  const endX = (endTileX + 0.25) * tileSize;
  const endY = endTileY * tileSize + 12;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const animal = scene.add
    .image(startX, startY, perch)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt((endTileY + 1) * tileSize, heightTiles * tileSize))
    .setName(art.name)
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      // Only the visual follows the clock; the run and its RNG stay untouched.
      const time = motion?.matches ? 0 : state.elapsedSec % 8;
      const visible =
        state.regionId === art.region &&
        state.phase === "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow") &&
        time < 6;
      if (animal.visible !== visible) animal.setVisible(visible);
      if (!visible) return;
      const progress = Math.min(1, Math.max(0, (time - 3) / 1.35));
      const key = progress > 0 && progress < 1 ? glide : perch;
      if (animal.texture.key !== key) animal.setTexture(key);
      animal.setPosition(
        Math.round(startX + (endX - startX) * progress),
        Math.round(startY + (endY - startY) * progress),
      );
    },
    destroy: () => animal.destroy(),
  };
}
