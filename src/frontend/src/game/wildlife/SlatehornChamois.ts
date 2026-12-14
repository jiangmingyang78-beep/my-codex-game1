import type { RunState } from "@/core/types";
import art from "@/data/adventureSlatehornChamois.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["slatehorn-chamois:watch", "slatehorn-chamois:nose"] as const;

export function createSlatehornChamois(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.shelf;
  const tile = ty * world.widthTiles + tx;
  if (
    world.tiles[tile] !== TILE.snow ||
    world.tiles[tile - world.widthTiles] !== TILE.wall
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
  const y = (ty + 0.875) * world.tileSize;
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
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible || reducedMotion) return;
      const key = state.elapsedSec % 5 < 1.5 ? poses[1] : poses[0];
      if (sprite.texture.key !== key) sprite.setTexture(key);
    },
    destroy: () => sprite.destroy(),
  };
}
