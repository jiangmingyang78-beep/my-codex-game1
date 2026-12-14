import type { RunState } from "@/core/types";
import art from "@/data/adventureSilverlegSnowFly.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["silverleg-snow-fly:rest", "silverleg-snow-fly:step"] as const;
const sides = [0, 1, 2, 3, 3, 2, 1, 0] as const;

export function createSilverlegSnowFly(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  if (world.tiles[ty * world.widthTiles + tx] !== TILE.snow) return null;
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
  const y = (ty + 0.6) * world.tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const fly = scene.add
    .image(x, Math.floor(y), poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize) + 0.1)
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
      if (fly.visible !== visible) fly.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches
        ? 0
        : Math.floor(((state.elapsedSec % 4) * 8) / 4);
      const key = poses[beat % 2];
      const nextX = x + sides[beat];
      if (fly.x !== nextX) fly.x = nextX;
      if (fly.flipX !== beat >= 4) fly.setFlipX(beat >= 4);
      if (fly.texture.key !== key) fly.setTexture(key);
    },
    destroy: () => fly.destroy(),
  };
}
