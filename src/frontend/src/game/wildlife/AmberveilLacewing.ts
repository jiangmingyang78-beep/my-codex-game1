import type { RunState } from "@/core/types";
import art from "@/data/adventureAmberveilLacewing.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const folded = "amberveil-lacewing:folded";
const spread = "amberveil-lacewing:spread";

export function createAmberveilLacewing(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const { tiles, widthTiles, heightTiles, tileSize } = world;
  const [tx, ty] = art.eave;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.snow || tiles[cell + widthTiles] !== TILE.wall)
    return null;

  for (const [key, rows] of [
    [folded, art.closed],
    [spread, art.open],
  ] as const) {
    if (scene.textures.exists(key)) continue;
    registerCanvasTexture(
      scene,
      key,
      gen.generate({
        key,
        pattern: rows.join("\n"),
        palette: art.palette,
        refine: false,
      }),
    );
  }

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.875) * tileSize;
  const insect = scene.add
    .image(x, y, folded)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setName(art.name)
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        state.weather.weatherId === "clear";
      if (insect.visible !== visible) insect.setVisible(visible);
      if (!visible) return;
      const beat = state.elapsedSec % 7;
      const pose =
        !motion?.matches && beat >= 2.5 && beat < 3.8 ? spread : folded;
      if (insect.texture.key !== pose) insect.setTexture(pose);
    },
    destroy: () => insect.destroy(),
  };
}
