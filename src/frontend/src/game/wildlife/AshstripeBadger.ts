import type { RunState } from "@/core/types";
import art from "@/data/adventureAshstripeBadger.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["ashstripe-badger:sniff", "ashstripe-badger:scrape"] as const;

export function createAshstripeBadger(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.bank;
  const { tileSize, widthTiles, heightTiles } = world;
  if (world.tiles[ty * widthTiles + tx] !== TILE.snow) return null;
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
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.75) * tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);
  const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;
      const motion = !reduce?.matches;
      const beat = state.elapsedSec % 6;
      const key =
        motion && ((beat >= 1 && beat < 1.4) || (beat >= 1.7 && beat < 2.1))
          ? poses[1]
          : poses[0];
      if (sprite.texture.key !== key) sprite.setTexture(key);
    },
    destroy: () => sprite.destroy(),
  };
}
