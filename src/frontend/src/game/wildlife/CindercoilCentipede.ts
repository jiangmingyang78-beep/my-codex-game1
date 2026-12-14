import type { RunState } from "@/core/types";
import art from "@/data/adventureCindercoilCentipede.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["cindercoil:rest", "cindercoil:scuttle"] as const;

export function createCindercoilCentipede(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const lamp = world.objects.get(art.lampId);
  const { tileSize, widthTiles, tiles } = world;
  const [tx, ty] = art.tile;
  if (
    lamp?.kind !== "mirror_lamp" ||
    tiles[ty * widthTiles + tx] !== TILE.floor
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
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.5) * tileSize;
  const actor = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth(RENDER_DEPTH.footprints + 0.02)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  return {
    sync(
      state: Pick<
        RunState,
        "regionId" | "changesByObjectId" | "phase" | "weather" | "elapsedSec"
      >,
    ) {
      const shown =
        state.regionId === lamp.regionId &&
        state.phase === "night" &&
        state.changesByObjectId[lamp.id]?.lit === true &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (actor.visible !== shown) actor.setVisible(shown);
      if (!shown) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 4;
      const step = Math.min(
        4,
        Math.max(0, 8 * (beat - 1)),
        Math.max(0, 8 * (3 - beat)),
      );
      const nextX = x + Math.round(step);
      const pose =
        step > 0 && Math.floor(beat * 10) % 2 === 0 ? poses[1] : poses[0];
      if (actor.x !== nextX) actor.setX(nextX);
      if (actor.texture.key !== pose) actor.setTexture(pose);
    },
    destroy: () => actor.destroy(),
  };
}
