import type { RunState } from "@/core/types";
import art from "@/data/adventureCinderseamEarwig.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const key = ["cinderseam-earwig:rest", "cinderseam-earwig:step"] as const;

export function createCinderseamEarwig(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.seam;
  const at = ty * world.widthTiles + tx;
  const size = world.tileSize;
  if (world.tiles[at] !== TILE.floor || world.tiles[at + 1] !== TILE.wall)
    return null;

  for (const [index, texture] of key.entries()) {
    if (!scene.textures.exists(texture)) {
      registerCanvasTexture(
        scene,
        texture,
        gen.generate({
          key: texture,
          pattern: art.frames[index].join("\n"),
          palette: art.palette,
          refine: false,
        }),
      );
    }
  }

  const x = (tx + 0.52) * size;
  const y = (ty + 0.64) * size;
  const sprite = scene.add
    .image(x, y, key[0])
    .setName(art.name)
    .setDepth(entityDepthAt(y, world.heightTiles * size))
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "night" &&
        state.weather.weatherId === "clear";
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 5.6;
      const peek = Math.min(1, (beat - 1.5) / 0.65, (4.8 - beat) / 0.55);
      const slide = Math.round(5 * Math.max(0, peek));
      const stepping =
        (beat > 1.5 && beat < 2.15) || (beat > 4.25 && beat < 4.8);
      const pose = key[stepping && Math.floor(beat * 12) % 2 ? 1 : 0];
      if (sprite.x !== x - slide) sprite.setX(x - slide);
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
