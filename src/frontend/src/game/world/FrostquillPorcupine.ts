import type { RunState } from "@/core/types";
import art from "@/data/adventureFrostquillPorcupine.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "frostquill-porcupine:watch",
  "frostquill-porcupine:gnaw",
] as const;

export function createFrostquillPorcupine(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.tree;
  const tree = ty * world.widthTiles + tx;
  if (world.tiles[tree] !== TILE.tree || world.tiles[tree + 1] !== TILE.snow)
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

  const x = (tx + 1.25) * world.tileSize;
  const y = (ty + 0.6) * world.tileSize;
  const sprite = scene.add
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
        state.phase === "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible || reducedMotion) return;
      const key = state.elapsedSec % 4 < 1.2 ? poses[1] : poses[0];
      if (sprite.texture.key !== key) sprite.setTexture(key);
    },
    destroy: () => sprite.destroy(),
  };
}
