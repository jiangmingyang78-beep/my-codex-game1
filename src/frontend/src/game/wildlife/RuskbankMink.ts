import type { RunState } from "@/core/types";
import art from "@/data/adventureRuskbankMink.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const rest = "ruskbank-mink:rest";
const stride = "ruskbank-mink:stride";
const arch = "ruskbank-mink:arch";

export function createRuskbankMink(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.bank;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  const bank = ty * widthTiles + tx;
  if (
    tiles[bank - 1] !== TILE.snow ||
    tiles[bank] !== TILE.snow ||
    tiles[bank + 1] !== TILE.snow ||
    tiles[bank - widthTiles] !== TILE.ice
  )
    return null;

  for (const [i, key] of [rest, stride, arch].entries()) {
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

  const x = tx * tileSize;
  const y = Math.round((ty + 0.4) * tileSize);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const mink = scene.add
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
        state.phase === "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (mink.visible !== visible) mink.setVisible(visible);
      if (!visible) return;

      // Lope along the ice edge and pause at each end.
      const beat = motion?.matches ? 0 : state.elapsedSec % 9;
      const back = beat >= 5.5;
      const travel = Math.max(0, Math.min(1, (beat - (back ? 5.5 : 1.5)) / 2));
      const offset = back ? 1 - travel : travel;
      const key =
        travel === 0 || travel === 1
          ? rest
          : Math.floor(beat * 7) % 2 === 0
            ? stride
            : arch;
      if (mink.texture.key !== key) mink.setTexture(key);
      if (mink.flipX !== back) mink.setFlipX(back);
      mink.x = x + Math.round(tileSize * offset);
    },
    destroy: () => mink.destroy(),
  };
}
