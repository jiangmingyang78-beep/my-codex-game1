import type { RunState } from "@/core/types";
import art from "@/data/adventureSootscaleSkink.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["sootscale-skink:bask", "sootscale-skink:alert"] as const;

export function createSootscaleSkink(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  if (world.tiles[ty * world.widthTiles + tx] !== TILE.floor) return null;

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

  const x = (tx + 0.5) * world.tileSize;
  const y = (ty + 0.75) * world.tileSize;
  const skink = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        state.weather.weatherId === "clear";
      if (skink.visible !== visible) skink.setVisible(visible);
      if (!visible) return;

      const beat = state.elapsedSec % 7;
      const alert = !motion?.matches && beat >= 2 && beat < 3;
      const key = poses[Number(alert)];
      if (skink.texture.key !== key) skink.setTexture(key);
    },
    destroy: () => skink.destroy(),
  };
}
