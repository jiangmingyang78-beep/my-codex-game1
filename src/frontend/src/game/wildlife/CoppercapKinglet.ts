import type { RunState } from "@/core/types";
import art from "@/data/adventureCoppercapKinglet.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["coppercap-kinglet:perch", "coppercap-kinglet:hover"] as const;

export function createCoppercapKinglet(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tree;
  const { widthTiles, heightTiles, tiles, tileSize } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.tree || tiles[cell + 1] !== TILE.snow) return null;

  for (const [index, key] of poses.entries()) {
    if (!scene.textures.exists(key)) {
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
  }

  const x = (tx + 1.375) * tileSize;
  const y = (ty + 0.75) * tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const bird = scene.add
    .image(x, y, poses[0])
    .setOrigin(0.5, 1)
    .setName(art.name)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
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
      const beat = motion?.matches ? 0 : state.elapsedSec % 5;
      const hover = beat >= 2 && beat < 3;
      const pose = hover ? poses[1] : poses[0];
      const perchY = hover ? y - 3 : y;
      if (bird.texture.key !== pose) bird.setTexture(pose);
      if (bird.y !== perchY) bird.setY(perchY);
    },
    destroy: () => bird.destroy(),
  };
}
