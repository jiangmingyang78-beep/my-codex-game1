import type { RunState } from "@/core/types";
import art from "@/data/adventureBarkstripeChipmunk.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "barkstripe-chipmunk:watch",
  "barkstripe-chipmunk:sniff",
] as const;

export function createBarkstripeChipmunk(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  const { widthTiles, heightTiles, tileSize } = world;
  const cell = ty * widthTiles + tx;
  if (
    world.tiles[cell] !== TILE.snow ||
    world.tiles[cell - widthTiles] !== TILE.tree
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

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.625) * tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);

  const motion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
  const retreat = (tileSize * 1.4) ** 2;
  return {
    sync(
      state: Pick<
        RunState,
        "regionId" | "phase" | "weather" | "elapsedSec" | "hero"
      >,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        state.weather.weatherId === "clear" &&
        (state.hero.x - x) ** 2 + (state.hero.y - y) ** 2 >= retreat;
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;
      const key =
        !motion.matches && state.elapsedSec % 3 < 0.8 ? poses[1] : poses[0];
      if (sprite.texture.key !== key) sprite.setTexture(key);
    },
    destroy: () => sprite.destroy(),
  };
}
