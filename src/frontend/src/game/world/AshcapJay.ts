import type { RunState } from "@/core/types";
import art from "@/data/adventureAshcapJay.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const rest = "ashcap-jay:rest";
const cache = "ashcap-jay:cache";

export function createAshcapJay(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tree;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  if (tiles[ty * widthTiles + tx] !== TILE.tree) return null;

  for (const [i, key] of [rest, cache].entries()) {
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

  const [dx, dy] = art.perchOffset;
  const treeBase = (ty + 1) * tileSize - 1;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const bird = scene.add
    .image((tx + 0.5) * tileSize + dx, treeBase + dy, rest)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(treeBase, heightTiles * tileSize) + 0.125)
    .setName(art.name)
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
      const beat = state.elapsedSec % 8;
      const key = !motion?.matches && beat >= 2.5 && beat < 4 ? cache : rest;
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
