import type { RunState } from "@/core/types";
import art from "@/data/adventureRosewhiskerSnowMole.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "rosewhisker-snow-mole:peek",
  "rosewhisker-snow-mole:tuck",
] as const;

export function createRosewhiskerSnowMole(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ledge;
  const { widthTiles, heightTiles, tiles, tileSize } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.snow || tiles[cell + widthTiles] !== TILE.bog)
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

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.75) * tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const mole = scene.add
    .image(x, y, poses[0])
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
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (mole.visible !== visible) mole.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 8;
      const pose = beat >= 4 ? poses[1] : poses[0];
      if (mole.texture.key !== pose) mole.setTexture(pose);
    },
    destroy: () => mole.destroy(),
  };
}
