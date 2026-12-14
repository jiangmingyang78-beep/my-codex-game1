import type { RunState } from "@/core/types";
import art from "@/data/adventureSlatecrestSandpiper.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "slatecrest-sandpiper:watch",
  "slatecrest-sandpiper:probe",
] as const;

export function createSlatecrestSandpiper(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.bank;
  const cell = ty * world.widthTiles + tx;
  if (world.tiles[cell] !== TILE.bog || world.tiles[cell - 1] !== TILE.path)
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
  const y = (ty + 0.72) * world.tileSize;
  const bird = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "freezing_fog");
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible) return;
      // Probe beside the path twice, then lift the head without leaving the shore.
      const beat = reducedMotion ? 0 : state.elapsedSec % 3.5;
      const probe =
        (beat >= 0.65 && beat < 0.95) || (beat >= 1.2 && beat < 1.5);
      const key = poses[probe ? 1 : 0];
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
