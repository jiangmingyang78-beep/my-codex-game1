import type { RunState } from "@/core/types";
import art from "@/data/adventureRussetbandWoollyBear.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "russetband-woolly-bear:bask",
  "russetband-woolly-bear:crawl",
] as const;

export function createRussetbandWoollyBear(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.shelf;
  const { heightTiles, tileSize, tiles, widthTiles } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.snow || tiles[cell + widthTiles] !== TILE.path)
    return null;

  for (const [index, key] of poses.entries()) {
    if (!scene.textures.exists(key)) {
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
  }

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.75) * tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const larva = scene.add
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
      if (larva.visible !== visible) larva.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 8;
      const inward = beat >= 6;
      const travel = Math.min(1, Math.max(0, (beat - (inward ? 6 : 2)) / 1.5));
      const crawl =
        travel > 0 && travel < 1 && Math.floor(travel * 6) % 2 === 0;
      const pose = crawl ? poses[1] : poses[0];
      const position = x + Math.round(4 * (inward ? 1 - travel : travel));
      if (larva.texture.key !== pose) larva.setTexture(pose);
      if (larva.x !== position) larva.setX(position);
      if (larva.flipX !== inward) larva.setFlipX(inward);
    },
    destroy: () => larva.destroy(),
  };
}
