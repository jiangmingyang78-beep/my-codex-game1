import type { RunState } from "@/core/types";
import art from "@/data/adventurePinecacheNutcracker.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const alert = "adventure-pinecache-nutcracker";
const cache = "adventure-pinecache-nutcracker-cache";

export function createPinecacheNutcracker(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const { tiles, widthTiles, heightTiles, tileSize } = world;
  const at = art.tileY * widthTiles + art.tileX;
  if (tiles[at] !== TILE.snow || tiles[at + 1] !== TILE.tree) return null;

  for (const [key, rows] of [
    [alert, art.alert],
    [cache, art.cache],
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

  const x = (art.tileX + 0.5) * tileSize;
  const y = (art.tileY + 0.5) * tileSize;
  const bird = scene.add
    .image(x, y, alert)
    .setName(art.name)
    .setDepth(entityDepthAt(y + 4, heightTiles * tileSize))
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(state: Pick<RunState, "elapsedSec" | "phase" | "weather">): void {
      const weather = state.weather.weatherId;
      const visible =
        state.phase === "day" &&
        (weather === "clear" || weather === "light_snow");
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible) return;
      const beat = state.elapsedSec % 6;
      const key = !motion?.matches && beat >= 2 && beat < 3.4 ? cache : alert;
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy(): void {
      bird.destroy();
    },
  };
}
