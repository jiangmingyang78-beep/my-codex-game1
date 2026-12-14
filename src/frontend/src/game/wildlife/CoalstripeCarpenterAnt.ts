import type { RunState } from "@/core/types";
import art from "@/data/adventureCoalstripeCarpenterAnt.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const rest = "coalstripe-carpenter-ant:rest";
const step = "coalstripe-carpenter-ant:step";

export function createCoalstripeCarpenterAnt(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const { tiles, widthTiles, heightTiles, tileSize } = world;
  const [tx, ty] = art.seam;
  const at = ty * widthTiles + tx;
  if (tiles[at] !== TILE.snow || tiles[at - 1] !== TILE.floor) return null;

  for (const [key, rows] of [
    [rest, art.rest],
    [step, art.step],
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
  const x = (tx + 0.25) * tileSize;
  const y = (ty + 0.625) * tileSize;
  const ant = scene.add
    .image(x, y, rest)
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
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
      if (ant.visible !== visible) ant.setVisible(visible);
      if (!visible) return;

      const beat = motion?.matches ? 0 : state.elapsedSec % 6;
      const walking = beat >= 2 && beat < 4;
      const progress = walking ? 1 - Math.abs(beat - 3) : 0;
      const offset = Math.round(6 * progress);
      const pose = walking && Math.floor(beat * 8) % 2 === 0 ? step : rest;
      if (ant.x !== x + offset) ant.setX(x + offset);
      const returning = walking && beat >= 3;
      if (ant.flipX !== returning) ant.setFlipX(returning);
      if (ant.texture.key !== pose) ant.setTexture(pose);
    },
    destroy: () => ant.destroy(),
  };
}
