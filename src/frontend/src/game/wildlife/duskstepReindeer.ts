import { cycleSec } from "@/core/clock";
import type { BalanceData } from "@/core/dataTypes";
import type { RunState } from "@/core/types";
import art from "@/data/adventureDuskstepReindeer.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = ["duskstep-reindeer:stand", "duskstep-reindeer:paw"] as const;

export function createDuskstepReindeer(
  scene: Phaser.Scene,
  world: World,
  balance: BalanceData,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  const start = ty * world.widthTiles + tx;
  if (world.tiles[start] !== TILE.snow || world.tiles[start + 1] !== TILE.snow)
    return null;
  for (const [i, key] of frames.entries()) {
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
  const x = (tx + 1) * world.tileSize;
  const y = (ty + 1) * world.tileSize - 2;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const period = cycleSec(balance);
  const lastLight = balance.clock.daySec * art.lateDayFraction;
  const animal = scene.add
    .image(x, y, frames[0])
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize) + 0.1)
    .setName(art.name)
    .setVisible(false);
  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        state.elapsedSec % period >= lastLight &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (animal.visible !== visible) animal.setVisible(visible);
      if (!visible) return;
      const frame =
        !motion?.matches && state.elapsedSec % 4.8 < 0.65
          ? frames[1]
          : frames[0];
      if (animal.texture.key !== frame) animal.setTexture(frame);
    },
    destroy: () => animal.destroy(),
  };
}
