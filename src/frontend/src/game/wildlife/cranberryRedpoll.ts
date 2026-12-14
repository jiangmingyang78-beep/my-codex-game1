import type { RunState } from "@/core/types";
import art from "@/data/adventureCranberryRedpoll.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["cranberry-redpoll:perch", "cranberry-redpoll:feed"] as const;

export function createCranberryRedpoll(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tree;
  if (world.tiles[ty * world.widthTiles + tx] !== TILE.tree) return null;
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
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const trunkBase = (ty + 1) * world.tileSize - 1;
  const bird = scene.add
    .image((tx + 0.75) * world.tileSize, trunkBase - 11, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(
      entityDepthAt(trunkBase, world.heightTiles * world.tileSize) + 0.1,
    )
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
      const key =
        !reduced?.matches && state.elapsedSec % 3.6 < 0.6 ? poses[1] : poses[0];
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
