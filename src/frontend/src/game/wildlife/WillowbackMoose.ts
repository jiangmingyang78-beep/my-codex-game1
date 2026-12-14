import type { RunState } from "@/core/types";
import art from "@/data/adventureWillowbackMoose.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["willowback-moose:stand", "willowback-moose:browse"] as const;

export function createWillowbackMoose(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.bank;
  const { tiles, tileSize } = world;
  const bank = ty * world.widthTiles + tx;
  if (
    tiles[bank] !== TILE.snow ||
    tiles[bank + 1] !== TILE.snow ||
    tiles[bank + 2] !== TILE.bog
  )
    return null;

  for (const [i, key] of poses.entries()) {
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

  const x = (tx + 1) * tileSize;
  const y = (ty + 0.75) * tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const animal = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * tileSize))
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
      const pose =
        !motion?.matches && state.elapsedSec % 6 < 1.45 ? poses[1] : poses[0];
      if (animal.texture.key !== pose) animal.setTexture(pose);
    },
    destroy: () => animal.destroy(),
  };
}
