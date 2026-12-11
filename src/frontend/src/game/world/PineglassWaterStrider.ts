import type { RunState } from "@/core/types";
import art from "@/data/adventurePineglassWaterStrider.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["pineglass-strider:still", "pineglass-strider:stroke"] as const;

export function createPineglassWaterStrider(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.pool;
  const tile = ty * world.widthTiles + tx;
  if (world.tiles[tile] !== TILE.bog || world.tiles[tile + 1] !== TILE.bog)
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
    .setDepth(RENDER_DEPTH.footprints - 0.01)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const show =
        state.regionId === art.region &&
        state.phase === "day" &&
        state.weather.weatherId === "clear";
      if (sprite.visible !== show) sprite.setVisible(show);
      if (!show) return;
      const still = motion?.matches === true;
      const cycle = state.elapsedSec % 4;
      const reverse = !still && cycle >= 2;
      const burst = cycle % 2;
      const offset = Math.round(8 * Math.min(1, burst / 0.32));
      const nextX = still ? x : x + (reverse ? 8 - offset : offset);
      const pose = !still && burst < 0.32 ? poses[1] : poses[0];
      if (sprite.x !== nextX) sprite.setX(nextX);
      if (sprite.flipX !== reverse) sprite.setFlipX(reverse);
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy() {
      sprite.destroy();
    },
  };
}
