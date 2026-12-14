import type { RunState } from "@/core/types";
import art from "@/data/adventureChalkveilLichenMoth.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "chalkveil-lichen-moth:rest",
  "chalkveil-lichen-moth:spread",
] as const;

export function createChalkveilLichenMoth(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ledge;
  const { widthTiles, tiles, tileSize } = world;
  const tile = ty * widthTiles + tx;
  if (tiles[tile] !== TILE.floor || tiles[tile - widthTiles] !== TILE.wall)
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
  const moth = scene.add
    .image((tx + 0.5) * tileSize, ty * tileSize + 5, poses[0])
    .setOrigin(0.5, 1)
    .setName(art.name)
    .setDepth(RENDER_DEPTH.footprints + 0.01)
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
      if (moth.visible !== visible) moth.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 4;
      const frame = poses[beat >= 1.5 && beat < 2.5 ? 1 : 0];
      if (moth.texture.key !== frame) moth.setTexture(frame);
    },
    destroy: () => moth.destroy(),
  };
}
