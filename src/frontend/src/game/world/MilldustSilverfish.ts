import type { RunState } from "@/core/types";
import art from "@/data/adventureMilldustSilverfish.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "milldust-silverfish:still",
  "milldust-silverfish:creep",
] as const;

export function createMilldustSilverfish(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.tile;
  const cell = ty * world.widthTiles + tx;
  if (world.tiles[cell] !== TILE.floor || world.tiles[cell - 1] !== TILE.wall)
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

  const x = (tx + 0.5) * world.tileSize;
  const y = (ty + 0.6) * world.tileSize;
  const insect = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
    .setVisible(false);

  return {
    sync(state: Pick<RunState, "regionId" | "phase" | "elapsedSec">) {
      const visible = state.regionId === art.region && state.phase === "night";
      if (insect.visible !== visible) insect.setVisible(visible);
      if (!visible || reducedMotion) return;

      const cycle = state.elapsedSec % 3;
      const key = cycle < 0.5 ? poses[1] : poses[0];
      if (insect.texture.key !== key) insect.setTexture(key);
    },
    destroy: () => insect.destroy(),
  };
}
