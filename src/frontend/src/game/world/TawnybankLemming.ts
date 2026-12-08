import type { RunState } from "@/core/types";
import art from "@/data/adventureTawnybankLemming.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const rest = "tawnybank-lemming:rest";
const sniff = "tawnybank-lemming:sniff";
const dart = "tawnybank-lemming:dart";

export function createTawnybankLemming(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.spot;
  const { widthTiles, heightTiles, tileSize, tiles } = world;
  const cell = ty * widthTiles + tx;
  if (tiles[cell] !== TILE.bog || tiles[cell + widthTiles] !== TILE.path)
    return null;

  for (const [i, key] of [rest, sniff, dart].entries()) {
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
  const y = (ty + 0.75) * tileSize;
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const lemming = scene.add
    .image(x, y, rest)
    .setOrigin(0.5, 1)
    .setName(art.name)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);

  return {
    sync(
      state: Pick<
        RunState,
        "regionId" | "phase" | "weather" | "elapsedSec" | "hero"
      >,
    ) {
      const dx = state.hero.x - x;
      const dy = state.hero.y - y;
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow") &&
        dx * dx + dy * dy > 22 * 22;
      if (lemming.visible !== visible) lemming.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 8;
      // Nose the bank, then make a short dash back toward cover.
      const key =
        beat >= 5 && beat < 5.6 ? dart : beat >= 2 && beat < 5 ? sniff : rest;
      lemming.x = x + (key === sniff ? 4 : 0);
      if (lemming.texture.key !== key) lemming.setTexture(key);
    },
    destroy: () => lemming.destroy(),
  };
}
