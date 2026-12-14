import type { RunState } from "@/core/types";
import art from "@/data/adventureRimebackWolverine.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = [
  "rimeback-wolverine:watch",
  "rimeback-wolverine:sniff",
] as const;

export function createRimebackWolverine(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  const start = ty * world.widthTiles + tx;
  if (world.tiles[start] !== TILE.snow || world.tiles[start + 1] !== TILE.snow)
    return null;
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
  const x = (tx + 1) * world.tileSize;
  const y = (ty + 1) * world.tileSize - 2;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const animal = scene.add
    .image(x, y, frames[0])
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize) + 0.1)
    .setName(art.name)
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
      if (animal.visible !== visible) animal.setVisible(visible);
      if (!visible) return;
      const frame =
        !motion?.matches && state.elapsedSec % 5.2 < 0.95
          ? frames[1]
          : frames[0];
      if (animal.texture.key !== frame) animal.setTexture(frame);
    },
    destroy: () => animal.destroy(),
  };
}
