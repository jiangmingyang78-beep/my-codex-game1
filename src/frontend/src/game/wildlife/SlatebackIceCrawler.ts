import type { RunState } from "@/core/types";
import art from "@/data/adventureSlatebackIceCrawler.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["slateback-crawler:rest", "slateback-crawler:step"] as const;

export function createSlatebackIceCrawler(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ledge;
  if (world.tiles[ty * world.widthTiles + tx] !== TILE.floor) return null;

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
  const y = (ty + 0.5) * world.tileSize + 3;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setDepth(RENDER_DEPTH.fallingSnow - 0.05)
    .setName(art.name)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "elapsedSec" | "weather">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;
      const time = motion?.matches ? 0 : state.elapsedSec % 8;
      const moving = (time >= 1 && time < 3) || (time >= 5 && time < 7);
      const left = time >= 4;
      const progress = time % 4;
      const stride = Math.round(Math.min(2, Math.max(0, progress - 1)) * 3);
      const nextX = x + (left ? 6 - stride : stride);
      const pose =
        moving && Math.floor(time * 5) % 2 === 1 ? poses[1] : poses[0];
      if (sprite.x !== nextX) sprite.setX(nextX);
      if (sprite.flipX !== left) sprite.setFlipX(left);
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
