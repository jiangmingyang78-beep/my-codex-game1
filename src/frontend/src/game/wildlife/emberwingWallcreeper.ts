import type { RunState } from "@/core/types";
import art from "@/data/adventureEmberwingWallcreeper.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "emberwing-wallcreeper:cling",
  "emberwing-wallcreeper:fan",
] as const;

export function createEmberwingWallcreeper(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.wall;
  const i = ty * world.widthTiles + tx;
  if (
    world.tiles[i] !== TILE.wall ||
    world.tiles[i + world.widthTiles] !== TILE.snow
  )
    return null;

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
  const y = (ty + 0.875) * world.tileSize;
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

      // Flash the red wing patches during a short hitch up the wall.
      const beat = motion?.matches ? 0 : state.elapsedSec % 6;
      const fanned = beat >= 2 && beat < 2.7;
      const key = poses[Number(fanned)];
      const nextY = y - (beat >= 2 && beat < 3.6 ? 2 : 0);
      if (bird.y !== nextY) bird.y = nextY;
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
