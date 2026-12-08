import type { RunState } from "@/core/types";
import art from "@/data/adventureSpecklefinBurbot.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const glide = "specklefin-burbot:glide";
const stroke = "specklefin-burbot:stroke";

export function createSpecklefinBurbot(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.lane;
  const { widthTiles, tileSize, tiles } = world;
  const middle = ty * widthTiles + tx;
  if (
    tiles[middle - 1] !== TILE.ice ||
    tiles[middle] !== TILE.ice ||
    tiles[middle + 1] !== TILE.ice
  )
    return null;

  for (const [i, key] of [glide, stroke].entries()) {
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
  const y = (ty + 0.5) * tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const fish = scene.add
    .image(x, y, glide)
    .setName(art.name)
    .setDepth((RENDER_DEPTH.terrain.ice + RENDER_DEPTH.footprints) / 2)
    .setAlpha(0.78)
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (fish.visible !== visible) fish.setVisible(visible);
      if (!visible) return;

      // Glide beneath the ice and turn at the ends of the lane.
      const beat = motion?.matches ? 0 : state.elapsedSec % 12;
      const angle = (beat * Math.PI) / 6;
      const key = Math.floor(beat * 4) % 2 ? stroke : glide;
      const flip = Math.cos(angle) < 0;
      fish.x = x + Math.round(Math.sin(angle) * tileSize * 0.75);
      if (fish.texture.key !== key) fish.setTexture(key);
      if (fish.flipX !== flip) fish.setFlipX(flip);
    },
    destroy: () => fish.destroy(),
  };
}
