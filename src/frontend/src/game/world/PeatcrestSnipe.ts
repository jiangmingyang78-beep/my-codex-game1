import type { RunState } from "@/core/types";
import art from "@/data/adventurePeatcrestSnipe.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = [
  "peatcrest-snipe:watch",
  "peatcrest-snipe:probe",
  "peatcrest-snipe:step",
] as const;

export function createPeatcrestSnipe(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.bank;
  const { widthTiles, heightTiles, tiles, tileSize } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.bog || tiles[cell - widthTiles] !== TILE.path)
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
  const bird = scene.add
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
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 6;
      const probing = beat >= 2 && beat < 3.1;
      const stepping = beat >= 3.1 && beat < 4;
      const pose = probing ? poses[1] : stepping ? poses[2] : poses[0];
      if (bird.texture.key !== pose) {
        bird.setTexture(pose);
        bird.setPosition(x + (stepping ? 2 : 0), y);
      }
    },
    destroy: () => bird.destroy(),
  };
}
