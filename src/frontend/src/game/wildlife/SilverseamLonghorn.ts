import type { RunState } from "@/core/types";
import art from "@/data/adventureSilverseamLonghorn.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "silverseam-longhorn:rest",
  "silverseam-longhorn:sweep",
] as const;

export function createSilverseamLonghorn(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.edge;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  const i = ty * widthTiles + tx;
  if (tiles[i] !== TILE.snow || tiles[i - widthTiles] !== TILE.tree)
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
  const beetle = scene.add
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
        state.weather.weatherId === "clear";
      if (beetle.visible !== visible) beetle.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 5;
      const sweep =
        (beat >= 1.8 && beat < 2.25) || (beat >= 2.5 && beat < 2.95);
      const pose = sweep ? poses[1] : poses[0];
      if (beetle.texture.key !== pose) beetle.setTexture(pose);
    },
    destroy: () => beetle.destroy(),
  };
}
