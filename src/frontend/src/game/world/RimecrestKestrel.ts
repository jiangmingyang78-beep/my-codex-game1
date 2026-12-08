import type { RunState } from "@/core/types";
import art from "@/data/adventureRimecrestKestrel.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["rimecrest-kestrel:perch", "rimecrest-kestrel:scan"] as const;

export function createRimecrestKestrel(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ledge;
  const ledge = ty * world.widthTiles + tx;
  if (
    world.tiles[ledge] !== TILE.wall ||
    world.tiles[ledge + world.widthTiles] !== TILE.snow
  ) {
    return null;
  }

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

  const x = (tx + 0.5) * world.tileSize;
  const y = (ty + 0.75) * world.tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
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
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;
      const pose =
        !motion?.matches && state.elapsedSec % 5 < 1.5 ? poses[1] : poses[0];
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
