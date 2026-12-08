import type { RunState } from "@/core/types";
import art from "@/data/adventureAldercrestGrouse.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const rest = "aldercrest-grouse:rest";
const step = "aldercrest-grouse:step";
const peck = "aldercrest-grouse:peck";

export function createAldercrestGrouse(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.lane;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  const base = ty * widthTiles + tx;
  if (
    tiles[base - 1] !== TILE.snow ||
    tiles[base] !== TILE.snow ||
    tiles[base + 1] !== TILE.snow ||
    tiles[base - widthTiles] !== TILE.tree
  )
    return null;

  for (const [i, key] of [rest, step, peck].entries()) {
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
  const y = (ty + 0.75) * tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const grouse = scene.add
    .image(x, y, rest)
    .setOrigin(0.5, 1)
    .setName(art.name)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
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
      if (grouse.visible !== visible) grouse.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 10;
      // Take two short steps, peck for buds, then return to cover.
      const walking = (beat >= 2 && beat < 3) || (beat >= 8 && beat < 9);
      const key = walking ? step : beat >= 6 && beat < 7.2 ? peck : rest;
      const offset = beat >= 3 && beat < 8 ? 0.5 : walking ? 0.25 : 0;
      grouse.x = x + Math.round(tileSize * offset);
      if (grouse.texture.key !== key) grouse.setTexture(key);
    },
    destroy: () => grouse.destroy(),
  };
}
