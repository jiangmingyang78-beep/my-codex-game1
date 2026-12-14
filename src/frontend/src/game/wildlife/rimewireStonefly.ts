import type { RunState } from "@/core/types";
import art from "@/data/adventureRimewireStonefly.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["rimewire-stonefly:rest", "rimewire-stonefly:step"] as const;

export function createRimewireStonefly(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.bank;
  const cell = ty * world.widthTiles + tx;
  if (world.tiles[cell] !== TILE.snow || world.tiles[cell - 1] !== TILE.ice)
    return null;

  for (const [index, key] of poses.entries()) {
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
  const { tileSize, heightTiles } = world;
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.625) * tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);
  const reduced = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase !== "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;

      // A four-pixel patrol stays within the single snowy bank tile.
      const animate = !reduced.matches;
      const stride = animate ? Math.floor(state.elapsedSec * 3) % 8 : 4;
      const offset = animate ? 2 - Math.abs(stride - 4) : 0;
      const flip = stride < 4;
      const key = poses[stride % 2 ? 1 : 0];
      if (sprite.x !== x + offset) sprite.setX(x + offset);
      if (sprite.flipX !== flip) sprite.setFlipX(flip);
      if (sprite.texture.key !== key) sprite.setTexture(key);
    },
    destroy: () => sprite.destroy(),
  };
}
