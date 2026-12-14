import type { RunState } from "@/core/types";
import art from "@/data/adventureFrostbristleBoar.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const keys = ["frostbristle-boar:watch", "frostbristle-boar:root"] as const;

export function createFrostbristleBoar(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.bank;
  const { tileSize, widthTiles, heightTiles } = world;
  if (world.tiles[ty * widthTiles + tx] !== TILE.snow) return null;
  for (const [i, key] of keys.entries()) {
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
  const y = (ty + 0.8) * tileSize;
  const sprite = scene.add
    .image(x, y, keys[0])
    .setOrigin(0.5, 1)
    .setName(art.name)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);
  const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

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
      const phase = state.elapsedSec % 7;
      const rooting = !reduce?.matches && phase >= 1.2 && phase < 3.4;
      const key = rooting ? keys[1] : keys[0];
      const nudge = rooting && (phase < 1.8 || phase > 2.8) ? 1 : 0;
      if (sprite.x !== x + nudge) sprite.setX(x + nudge);
      if (sprite.texture.key !== key) sprite.setTexture(key);
    },
    destroy: () => sprite.destroy(),
  };
}
