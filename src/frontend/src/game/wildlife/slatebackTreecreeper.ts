import type { RunState } from "@/core/types";
import art from "@/data/adventureSlatebackTreecreeper.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const rest = "slateback-treecreeper:rest";
const hitch = "slateback-treecreeper:hitch";

export function createSlatebackTreecreeper(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tree;
  if (world.tiles[ty * world.widthTiles + tx] !== TILE.tree) return null;
  for (const [i, key] of [rest, hitch].entries()) {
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

  const x = (tx + 0.72) * world.tileSize;
  const baseY = (ty + 1) * world.tileSize + 3;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const bird = scene.add
    .image(Math.round(x), baseY, rest)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(baseY, world.heightTiles * world.tileSize))
    .setName(art.name)
    .setVisible(false);
  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const time = motion?.matches ? 0 : state.elapsedSec % 7;
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow") &&
        time < 5.5;
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible) return;
      // Three short trunk hitches, then disappear behind the upper branches.
      const step = Math.min(3, Math.floor(time / 1.25));
      const climbing = step > 0 && time - step * 1.25 < 0.28;
      const key = climbing ? hitch : rest;
      if (bird.texture.key !== key) bird.setTexture(key);
      bird.y = baseY - step * 4 - Number(climbing);
    },
    destroy: () => bird.destroy(),
  };
}
