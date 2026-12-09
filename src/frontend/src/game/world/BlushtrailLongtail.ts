import type { RunState } from "@/core/types";
import art from "@/data/adventureBlushtrailLongtail.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "blushtrail-longtail:perched",
  "blushtrail-longtail:flick",
] as const;

export function createBlushtrailLongtail(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.perchTree;
  const { tiles, widthTiles, heightTiles, tileSize } = world;
  const at = ty * widthTiles + tx;
  if (tiles[at] !== TILE.tree || tiles[at + 1] !== TILE.snow) return null;
  for (const [i, key] of poses.entries()) {
    if (!scene.textures.exists(key))
      registerCanvasTexture(
        scene,
        key,
        gen.generate({
          key,
          pattern: art.poses[i].join("\n"),
          palette: art.palette,
          refine: false,
        }),
      );
  }
  const perch = scene.add
    .image((tx + 1.05) * tileSize, (ty + 0.05) * tileSize, poses[0])
    .setName(art.name)
    .setDepth(entityDepthAt((ty + 1) * tileSize, heightTiles * tileSize))
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const { weatherId } = state.weather;
      const visible =
        state.regionId === "old_mill" &&
        state.phase === "day" &&
        (weatherId === "clear" || weatherId === "light_snow");
      if (perch.visible !== visible) perch.setVisible(visible);
      if (!visible) return;
      const beat = state.elapsedSec % 5;
      const key =
        !motion?.matches && beat >= 1.8 && beat < 2.45 ? poses[1] : poses[0];
      if (perch.texture.key !== key) perch.setTexture(key);
    },
    destroy: () => perch.destroy(),
  };
}
