import type { RunState } from "@/core/types";
import art from "@/data/adventureRosepineGrosbeak.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["rosepine-grosbeak:perch", "rosepine-grosbeak:nip"] as const;

export function createRosepineGrosbeak(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tree;
  const { tiles, widthTiles, heightTiles, tileSize } = world;
  const tile = ty * widthTiles + tx;
  if (tiles[tile] !== TILE.tree || tiles[tile + 1] !== TILE.snow) return null;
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
  const groundY = (ty + 1) * tileSize - 1;
  const bird = scene.add
    .image((tx + 0.87) * tileSize, groundY - 10, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(groundY, heightTiles * tileSize) + 0.1)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  return {
    sync(
      state: Pick<RunState, "regionId" | "elapsedSec" | "phase" | "weather">,
    ) {
      const weather = state.weather.weatherId;
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (weather === "clear" || weather === "light_snow");
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible) return;
      const beat = state.elapsedSec % 5;
      const pose =
        !motion?.matches && beat >= 2 && beat < 2.8 ? poses[1] : poses[0];
      if (bird.texture.key !== pose) bird.setTexture(pose);
    },
    destroy: () => bird.destroy(),
  };
}
