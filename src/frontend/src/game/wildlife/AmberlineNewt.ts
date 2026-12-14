import type { RunState } from "@/core/types";
import art from "@/data/adventureAmberlineNewt.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["amberline-newt:rest", "amberline-newt:wade"] as const;

export function createAmberlineNewt(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.bank;
  const cell = ty * world.widthTiles + tx;
  if (
    world.tiles[cell - 1] !== TILE.bog ||
    world.tiles[cell] !== TILE.bog ||
    world.tiles[cell + 1] !== TILE.path
  )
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
  const y = (ty + 0.75) * world.tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setOrigin(0.5, 1)
    .setName(art.name)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const weather = state.weather.weatherId;
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (weather === "clear" || weather === "freezing_fog");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible || reducedMotion) return;
      // Keep the feet in the mud as the tail moves through the shallows.
      const beat = state.elapsedSec % 7;
      const wading = beat >= 1.25 && beat < 4;
      const texture = poses[wading ? 1 : 0];
      const nextX = wading ? x + 2 : x;
      if (sprite.x !== nextX) sprite.setX(nextX);
      if (sprite.texture.key !== texture) sprite.setTexture(texture);
    },
    destroy: () => sprite.destroy(),
  };
}
