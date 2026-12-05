import type { RunState } from "@/core/types";
import art from "@/data/adventureFrostbarkNuthatch.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const perch = "frostbark-nuthatch:perch";
const creep = "frostbark-nuthatch:creep";

export function createFrostbarkNuthatch(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.tree;
  if (world.tiles[ty * world.widthTiles + tx] !== TILE.tree) return null;
  for (const [i, key] of [perch, creep].entries()) {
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

  const x = Math.round((tx + 0.95) * world.tileSize);
  const y = Math.round((ty + 0.5) * world.tileSize);
  const depth = entityDepthAt(y + 2, world.heightTiles * world.tileSize);
  const sprite = scene.add
    .image(x, y, perch)
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(depth)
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
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible || reducedMotion) return;
      const climbingDown = state.elapsedSec % 5 < 1.7;
      const key = climbingDown ? creep : perch;
      if (sprite.texture.key !== key) {
        sprite.setTexture(key);
        sprite.setY(climbingDown ? y + 4 : y);
      }
    },
    destroy: () => sprite.destroy(),
  };
}
