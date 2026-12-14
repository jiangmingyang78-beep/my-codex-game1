import type { RunState } from "@/core/types";
import art from "@/data/adventureAshneedleTwigMimic.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["ashneedle:twig", "ashneedle:step"] as const;

export function createAshneedleTwigMimic(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.plank;
  const cell = ty * world.widthTiles + tx;
  if (world.tiles[cell] !== TILE.floor || world.tiles[cell + 1] !== TILE.snow)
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
  const y = (ty + 0.5) * world.tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const nearEdge = (world.tileSize * 2.5) ** 2;

  return {
    sync(
      state: Pick<
        RunState,
        "regionId" | "phase" | "weather" | "elapsedSec" | "hero"
      >,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        state.weather.weatherId === "clear";
      if (visible !== sprite.visible) sprite.setVisible(visible);
      if (!visible) return;
      const still =
        motion?.matches ||
        (x - state.hero.x) ** 2 + (y - state.hero.y) ** 2 <= nearEdge;
      const beat = state.elapsedSec % 3;
      const pose = !still && beat >= 0.8 && beat < 1.6 ? poses[1] : poses[0];
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy() {
      sprite.destroy();
    },
  };
}
