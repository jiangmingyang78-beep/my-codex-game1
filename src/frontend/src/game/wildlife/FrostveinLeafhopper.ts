import type { RunState } from "@/core/types";
import art from "@/data/adventureFrostveinLeafhopper.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = [
  "frostvein-leafhopper:rest",
  "frostvein-leafhopper:hop",
] as const;

export function createFrostveinLeafhopper(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.bank;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.bog || tiles[cell - 1] !== TILE.path) return null;
  for (const [i, key] of frames.entries()) {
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

  const x = (tx + 0.45) * tileSize;
  const y = (ty + 0.7) * tileSize;
  const insect = scene.add
    .image(x, y, frames[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const shown =
        state.regionId === art.region &&
        state.phase === "day" &&
        state.weather.weatherId === "clear";
      if (insect.visible !== shown) insect.setVisible(shown);
      if (!shown) return;
      const beat = reducedMotion ? 0 : state.elapsedSec % 5.5;
      const hopping = beat >= 1.2 && beat < 1.55;
      const returning = beat >= 3.7 && beat < 4.05;
      const dx = beat >= 1.4 && beat < 3.9 ? 3 : 0;
      const key = frames[hopping || returning ? 1 : 0];
      if (insect.x !== x + dx) insect.x = x + dx;
      if (insect.texture.key !== key) insect.setTexture(key);
    },
    destroy: () => insect.destroy(),
  };
}
