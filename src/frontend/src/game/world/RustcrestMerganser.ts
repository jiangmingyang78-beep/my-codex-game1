import type { RunState } from "@/core/types";
import art from "@/data/adventureRustcrestMerganser.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "rustcrest-merganser:rest",
  "rustcrest-merganser:preen",
] as const;

export function createRustcrestMerganser(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.bank;
  const tile = ty * world.widthTiles + tx;
  if (world.tiles[tile] !== TILE.snow || world.tiles[tile - 1] !== TILE.ice)
    return null;

  for (const [i, key] of poses.entries()) {
    if (!scene.textures.exists(key)) {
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
  }

  const x = (tx + 0.5) * world.tileSize;
  const y = (ty + 0.625) * world.tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const bird = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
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
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible) return;
      const pose =
        !motion?.matches && state.elapsedSec % 6 >= 4.5 ? poses[1] : poses[0];
      if (bird.texture.key !== pose) bird.setTexture(pose);
    },
    destroy: () => bird.destroy(),
  };
}
