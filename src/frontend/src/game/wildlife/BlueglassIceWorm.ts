import type { RunState } from "@/core/types";
import art from "@/data/adventureBlueglassIceWorm.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["blueglass-ice-worm:coil", "blueglass-ice-worm:reach"] as const;

export function createBlueglassIceWorm(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ice;
  const tile = ty * world.widthTiles + tx;
  if (world.tiles[tile] !== TILE.ice || world.tiles[tile - 1] !== TILE.snow)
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
  const worm = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth(RENDER_DEPTH.footprints + 0.01)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<
        RunState,
        "regionId" | "phase" | "weather" | "elapsedSec" | "elements"
      >,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow") &&
        state.elements.surfaceAt(tx, ty, true) === "ice";
      if (worm.visible !== visible) worm.setVisible(visible);
      if (!visible) return;
      const cycle = motion?.matches ? 0 : state.elapsedSec % 6;
      const returning = cycle >= 3;
      const stride = Math.min(3, Math.floor((cycle % 3) * 3));
      const nextX = x + (returning ? 3 - stride : stride);
      const pose = cycle % 3 > 0 && cycle % 3 < 0.9 ? poses[1] : poses[0];
      if (worm.x !== nextX) worm.setX(nextX);
      if (worm.flipX !== returning) worm.setFlipX(returning);
      if (worm.texture.key !== pose) worm.setTexture(pose);
    },
    destroy: () => worm.destroy(),
  };
}
