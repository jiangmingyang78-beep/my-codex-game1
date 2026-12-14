import type { RunState } from "@/core/types";
import art from "@/data/adventureSootlaceWinterGnat.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "sootlace-winter-gnat:rest",
  "sootlace-winter-gnat:unfold",
  "sootlace-winter-gnat:hover",
] as const;

export function createSootlaceWinterGnat(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.edge;
  const { widthTiles, heightTiles, tiles, tileSize } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.snow || tiles[cell + 1] !== TILE.floor) return null;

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

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.625) * tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const insect = scene.add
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
      if (insect.visible !== visible) insect.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 7;
      const hovering = beat >= 3 && beat < 4.25;
      const pose = hovering
        ? poses[2]
        : beat >= 2 && beat < 3
          ? poses[1]
          : poses[0];
      if (insect.texture.key !== pose) {
        insect.setTexture(pose);
        insect.setPosition(x + (hovering ? 3 : 0), y - (hovering ? 4 : 0));
      }
    },
    destroy: () => insect.destroy(),
  };
}
