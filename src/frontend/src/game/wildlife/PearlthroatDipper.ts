import type { RunState } from "@/core/types";
import art from "@/data/adventurePearlthroatDipper.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["pearlthroat-dipper:watch", "pearlthroat-dipper:bob"] as const;

export function createPearlthroatDipper(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const { tiles, widthTiles, heightTiles, tileSize } = world;
  const [tx, ty] = art.bank;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.snow || tiles[cell + widthTiles] !== TILE.bog)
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
  const y = (ty + 0.75) * tileSize;
  const bird = scene.add
    .image((tx + 0.5) * tileSize, y, poses[0])
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setName(art.name)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible) return;
      const beat = state.elapsedSec % 4;
      const bob =
        !motion?.matches &&
        ((beat >= 1 && beat < 1.35) || (beat >= 1.6 && beat < 1.95));
      const key = bob ? poses[1] : poses[0];
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
