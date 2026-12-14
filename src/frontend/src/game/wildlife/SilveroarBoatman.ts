import type { RunState } from "@/core/types";
import art from "@/data/adventureSilveroarBoatman.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["silveroar-boatman:tuck", "silveroar-boatman:row"] as const;
const strokeSec = 3;

export function createSilveroarBoatman(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ice;
  const tile = ty * world.widthTiles + tx;
  if (world.tiles[tile] !== TILE.ice || world.tiles[tile + 1] !== TILE.ice)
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
  // Above the ice texture, below tracks and surface actors.
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth((RENDER_DEPTH.terrain.ice + RENDER_DEPTH.footprints) / 2)
    .setAlpha(0.84)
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
      if (visible !== sprite.visible) sprite.setVisible(visible);
      if (!visible) return;
      const stroke = state.elapsedSec % strokeSec;
      const flipping =
        !motion?.matches && state.elapsedSec % (strokeSec * 2) >= strokeSec;
      const distance = Math.round(5 * Math.min(1, stroke / 0.9));
      const nextX = motion?.matches
        ? x
        : x + (flipping ? 5 - distance : distance);
      const pose = !motion?.matches && stroke < 0.45 ? poses[1] : poses[0];
      if (sprite.x !== nextX) sprite.setX(nextX);
      if (sprite.flipX !== flipping) sprite.setFlipX(flipping);
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
