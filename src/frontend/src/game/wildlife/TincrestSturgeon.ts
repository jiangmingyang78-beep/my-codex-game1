import type { RunState } from "@/core/types";
import art from "@/data/adventureTincrestSturgeon.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["tincrest-sturgeon:glide", "tincrest-sturgeon:fan"] as const;

export function createTincrestSturgeon(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.shoal;
  const { widthTiles, tiles, tileSize } = world;
  const place = ty * widthTiles + tx;
  if (tiles[place] !== TILE.ice || tiles[place - widthTiles] !== TILE.ice)
    return null;

  for (const [i, key] of poses.entries()) {
    if (!scene.textures.exists(key))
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
  const y = (ty + 0.5) * tileSize;
  const fish = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth((RENDER_DEPTH.terrain.ice + RENDER_DEPTH.footprints) / 2)
    .setAlpha(0.78)
    .setVisible(false);
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const shown =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (fish.visible !== shown) fish.setVisible(shown);
      if (!shown) return;
      // Hover over the gravel under the ice, fanning the tail against the current.
      const beat = state.elapsedSec % 5;
      const fan = !reduced?.matches && beat >= 1 && beat < 2.25;
      const pose = poses[Number(fan)];
      if (fish.texture.key !== pose) fish.setTexture(pose);
      const rise = fan ? y - 2 : y;
      if (fish.y !== rise) fish.setY(rise);
    },
    destroy: () => fish.destroy(),
  };
}
