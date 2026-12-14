import type { RunState } from "@/core/types";
import art from "@/data/adventureSnowbellCranefly.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["snowbell-cranefly:folded", "snowbell-cranefly:raised"] as const;

export function createSnowbellCranefly(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.edge;
  const cell = ty * world.widthTiles + tx;
  if (
    world.tiles[cell] !== TILE.snow ||
    world.tiles[cell - 1] !== TILE.ice ||
    world.tiles[cell - world.widthTiles] !== TILE.path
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

  const x = (tx + 0.5) * world.tileSize;
  const y = (ty + 0.7) * world.tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setOrigin(0.5, 1)
    .setName(art.name)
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
      if (visible !== sprite.visible) sprite.setVisible(visible);
      if (!visible || reducedMotion) return;
      const beat = state.elapsedSec % 6;
      const lifted = beat >= 1.5 && beat < 2.5;
      const key = poses[lifted ? 1 : 0];
      if (sprite.texture.key !== key) sprite.setTexture(key);
      const nextY = lifted ? y - 1 : y;
      if (sprite.y !== nextY) sprite.setY(nextY);
    },
    destroy: () => sprite.destroy(),
  };
}
