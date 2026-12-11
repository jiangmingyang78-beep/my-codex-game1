import type { RunState } from "@/core/types";
import art from "@/data/adventureSiltcurlScud.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = ["siltcurl-scud:open", "siltcurl-scud:curl"] as const;

export function createSiltcurlScud(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ice;
  const i = ty * world.widthTiles + tx;
  if (world.tiles[i] !== TILE.ice || world.tiles[i + 1] !== TILE.ice)
    return null;

  for (const [index, key] of frames.entries()) {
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

  const x = (tx + 0.55) * world.tileSize;
  const y = (ty + 0.57) * world.tileSize;
  const sprite = scene.add
    .image(x, y, frames[0])
    .setName(art.name)
    .setDepth((RENDER_DEPTH.terrain.ice + RENDER_DEPTH.footprints) / 2)
    .setAlpha(0.86)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const weather = state.weather.weatherId;
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (weather === "clear" || weather === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;

      // Curl into a brief upstream kick, then drift back to the ice edge.
      const beat = motion?.matches ? 0 : state.elapsedSec % 4.8;
      const kick = Math.max(
        0,
        Math.min((beat - 1.8) / 0.35, (4 - beat) / 1.85),
      );
      const nextX = x + Math.round(6 * kick);
      const nextY = y - Math.round(3 * kick);
      const pose = frames[beat >= 1.65 && beat < 2.35 ? 1 : 0];
      if (sprite.x !== nextX || sprite.y !== nextY)
        sprite.setPosition(nextX, nextY);
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
