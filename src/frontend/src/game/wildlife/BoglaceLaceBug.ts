import type { RunState } from "@/core/types";
import art from "@/data/adventureBoglaceLaceBug.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["boglace-bug:rest", "boglace-bug:step"] as const;

export function createBoglaceLaceBug(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.edge;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  const at = ty * widthTiles + tx;
  if (tiles[at] !== TILE.snow || tiles[at + 1] !== TILE.bog) return null;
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
  const x = (tx + 0.65) * tileSize;
  const y = (ty + 0.62) * tileSize;
  const bug = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);

  return {
    sync(
      state: Pick<
        RunState,
        "hero" | "regionId" | "phase" | "weather" | "elapsedSec"
      >,
    ) {
      const weather = state.weather.weatherId;
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (weather === "clear" || weather === "freezing_fog");
      if (bug.visible !== visible) bug.setVisible(visible);
      if (!visible || reducedMotion) return;
      const near =
        (state.hero.x - x) ** 2 + (state.hero.y - y) ** 2 <=
        (tileSize * 2) ** 2;
      const step = near ? 0 : Math.floor(state.elapsedSec * 4) % 2;
      if (bug.texture.key !== poses[step]) bug.setTexture(poses[step]);
    },
    destroy: () => bug.destroy(),
  };
}
