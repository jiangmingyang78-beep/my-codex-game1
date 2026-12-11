import type { RunState } from "@/core/types";
import art from "@/data/adventureAmberbankWagtail.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["amberbank-wagtail:rest", "amberbank-wagtail:tail-up"] as const;

export function createAmberbankWagtail(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const [tx, ty] = art.bank;
  const { tiles, widthTiles, heightTiles, tileSize } = world;
  const at = ty * widthTiles + tx;
  if (tiles[at] !== TILE.path || tiles[at - widthTiles] !== TILE.ice)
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

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.65) * tileSize;
  const bird = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const weather = state.weather.weatherId;
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        (weather === "clear" || weather === "light_snow");
      if (bird.visible !== visible) bird.setVisible(visible);
      if (!visible || reducedMotion) return;
      const beat = state.elapsedSec % 2;
      const quickFlick = beat < 0.25 || (beat >= 0.5 && beat < 0.75);
      const key = quickFlick ? poses[1] : poses[0];
      if (bird.texture.key !== key) bird.setTexture(key);
    },
    destroy: () => bird.destroy(),
  };
}
