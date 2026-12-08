import type { RunState } from "@/core/types";
import art from "@/data/adventureCinderbrowWren.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const [perch, hop] = ["cinderbrow-wren:perch", "cinderbrow-wren:hop"] as const;

export function createCinderbrowWren(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  const { widthTiles, heightTiles, tileSize } = world;
  if (world.tiles[ty * widthTiles + tx] !== TILE.snow) return null;

  for (const [index, key] of [perch, hop].entries()) {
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

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.75) * tileSize;
  const sprite = scene.add
    .image(x, y, perch)
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);

  const media = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  let reduced = media?.matches ?? false;
  const updateMotion = (event: MediaQueryListEvent) => {
    reduced = event.matches;
  };
  media?.addEventListener("change", updateMotion);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;
      const phase = state.elapsedSec % 3.2;
      const airborne =
        !reduced &&
        ((phase >= 0.8 && phase < 1.1) || (phase >= 2.2 && phase < 2.5));
      const key = airborne ? hop : perch;
      if (sprite.texture.key !== key) sprite.setTexture(key);
      const nextX = !reduced && phase >= 1.0 && phase < 2.4 ? x + 3 : x;
      const nextY = airborne ? y - 2 : y;
      if (sprite.x !== nextX || sprite.y !== nextY)
        sprite.setPosition(nextX, nextY);
    },
    destroy() {
      media?.removeEventListener("change", updateMotion);
      sprite.destroy();
    },
  };
}
