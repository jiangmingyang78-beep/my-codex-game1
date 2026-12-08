import type { RunState } from "@/core/types";
import art from "@/data/adventureCopperbarkPillbug.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["copperbark-pillbug:open", "copperbark-pillbug:curled"] as const;
const curlTiles = 1.5;
const uncurlTiles = 2.5;

/** A stationary ambient animal; only its rendered silhouette reacts to approach. */
export function createCopperbarkPillbug(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  const cell = ty * world.widthTiles + tx;
  if (world.tiles[cell] !== TILE.snow || world.tiles[cell - 1] !== TILE.wall)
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

  const { tileSize, heightTiles } = world;
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.6) * tileSize;
  const curlSq = (curlTiles * tileSize) ** 2;
  const uncurlSq = (uncurlTiles * tileSize) ** 2;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);
  let curled = false;

  return {
    sync(state: Pick<RunState, "regionId" | "phase" | "weather" | "hero">) {
      const visible =
        state.regionId === art.region &&
        state.phase === "night" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) {
        curled = false;
        return;
      }
      const distanceSq = (state.hero.x - x) ** 2 + (state.hero.y - y) ** 2;
      curled = distanceSq <= (curled ? uncurlSq : curlSq);
      const pose = poses[curled ? 1 : 0];
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
