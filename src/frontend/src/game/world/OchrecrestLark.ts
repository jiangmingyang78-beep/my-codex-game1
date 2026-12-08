import type { RunState } from "@/core/types";
import art from "@/data/adventureOchrecrestLark.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["ochrecrest-lark:perch", "ochrecrest-lark:peck"] as const;

export function createOchrecrestLark(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.shelf;
  const { widthTiles, heightTiles, tiles, tileSize } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.snow || tiles[cell - widthTiles] !== TILE.path)
    return null;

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

  const x = (tx + 0.5) * tileSize;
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
      const peck = beat >= 2 && beat < 3;
      const pose = peck ? poses[1] : poses[0];
      const offset = beat >= 1.5 && beat < 3.5 ? 2 : 0;
      if (bird.texture.key !== pose) bird.setTexture(pose);
      if (bird.x !== x + offset) bird.setX(x + offset);
    },
    destroy: () => bird.destroy(),
  };
}
