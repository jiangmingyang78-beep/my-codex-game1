import type { RunState } from "@/core/types";
import art from "@/data/adventureSlatecaseCaddisfly.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "slatecase-caddisfly:tuck",
  "slatecase-caddisfly:reach",
] as const;
const crawlSec = 4;

export function createSlatecaseCaddisfly(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ice;
  const site = ty * world.widthTiles + tx;
  if (
    world.tiles[site] !== TILE.ice ||
    world.tiles[site + world.widthTiles] !== TILE.snow
  )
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
  const y = (ty + 0.65) * world.tileSize;
  const larva = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth((RENDER_DEPTH.terrain.ice + RENDER_DEPTH.footprints) / 2)
    .setAlpha(0.9)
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
      if (visible !== larva.visible) larva.setVisible(visible);
      if (!visible) return;
      const still = motion?.matches;
      const cycle = state.elapsedSec % (crawlSec * 2);
      const beat = cycle % crawlSec;
      const back = !still && cycle >= crawlSec;
      const pulled = Math.round(4 * Math.min(1, Math.max(0, beat - 1.6) / 1.5));
      const nextX = still ? x : x + (back ? 2 - pulled : pulled - 2);
      const pose = !still && beat >= 1.15 && beat < 2.45 ? poses[1] : poses[0];
      if (larva.texture.key !== pose) larva.setTexture(pose);
      if (larva.x !== nextX) larva.setX(nextX);
      if (larva.flipX !== back) larva.setFlipX(back);
    },
    destroy: () => larva.destroy(),
  };
}
