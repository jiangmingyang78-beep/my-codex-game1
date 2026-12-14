import type { RunState } from "@/core/types";
import art from "@/data/adventureSootgoldSalamander.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "sootgold-salamander:still",
  "sootgold-salamander:tail",
] as const;

export function createSootgoldSalamander(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.mud;
  const { widthTiles, tileSize, heightTiles, tiles } = world;
  const at = ty * widthTiles + tx;
  if (tiles[at] !== TILE.bog || tiles[at + widthTiles] !== TILE.path)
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
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.8) * tileSize;
  const animal = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "freezing_fog");
      if (animal.visible !== visible) animal.setVisible(visible);
      if (!visible) return;
      const beat = state.elapsedSec % 5;
      const key = poses[Number(!motion?.matches && beat >= 1.5 && beat < 3)];
      if (animal.texture.key !== key) animal.setTexture(key);
    },
    destroy: () => animal.destroy(),
  };
}
