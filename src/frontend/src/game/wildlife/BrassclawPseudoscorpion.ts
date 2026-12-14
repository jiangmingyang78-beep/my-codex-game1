import type { RunState } from "@/core/types";
import art from "@/data/adventureBrassclawPseudoscorpion.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["brassclaw:rest", "brassclaw:reach"] as const;

export function createBrassclawPseudoscorpion(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const lamp = world.objects.get(art.lampId);
  const [tx, ty] = art.tile;
  if (
    lamp?.kind !== "mirror_lamp" ||
    world.tiles[ty * world.widthTiles + tx] !== TILE.floor
  )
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

  const x = (tx + 0.5) * world.tileSize;
  const y = (ty + 0.5) * world.tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth(RENDER_DEPTH.footprints + 0.01)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<
        RunState,
        "regionId" | "changesByObjectId" | "phase" | "weather" | "elapsedSec"
      >,
    ) {
      const visible =
        state.regionId === lamp.regionId &&
        state.phase === "night" &&
        state.changesByObjectId[lamp.id]?.lit === true &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;

      const cycle = motion?.matches ? 0 : state.elapsedSec % 4;
      const pose = cycle >= 1 && cycle < 1.8 ? poses[1] : poses[0];
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
