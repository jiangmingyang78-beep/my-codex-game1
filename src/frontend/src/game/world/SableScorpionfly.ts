import type { RunState } from "@/core/types";
import art from "@/data/adventureSableScorpionfly.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const rest = "sable-scorpionfly:rest";
const leap = "sable-scorpionfly:leap";

export function createSableScorpionfly(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.shelf;
  const tile = ty * world.widthTiles + tx;
  if (
    world.tiles[tile] !== TILE.snow ||
    world.tiles[tile - world.widthTiles] !== TILE.wall
  )
    return null;

  for (const [index, key] of [rest, leap].entries()) {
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

  const x = (tx + 0.3) * world.tileSize;
  const y = (ty + 0.6) * world.tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const fly = scene.add
    .image(Math.round(x), Math.round(y), rest)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
    .setName(art.name)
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

      // Two short mirrored jumps. A long pause lets the tiny sprite read.
      const cycle = motion?.matches ? 0 : state.elapsedSec % 5;
      const back = cycle >= 2.5;
      const t = Math.min(1, Math.max(0, ((cycle % 2.5) - 0.65) / 0.5));
      const texture = t > 0 && t < 1 ? leap : rest;
      fly.x = Math.round(x + 7 * (back ? 1 - t : t));
      fly.y = Math.round(y - 12 * t * (1 - t));
      if (fly.flipX !== back) fly.setFlipX(back);
      if (fly.texture.key !== texture) fly.setTexture(texture);
    },
    destroy: () => fly.destroy(),
  };
}
