import type { RunState } from "@/core/types";
import art from "@/data/adventureMarshglassSnail.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const rest = "adventure-marshglass-snail";
const glide = "adventure-marshglass-snail-glide";

export function createMarshglassSnail(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const { tiles, widthTiles, heightTiles, tileSize } = world;
  const at = art.tileY * widthTiles + art.tileX;
  if (tiles[at] !== TILE.bog || tiles[at + 1] !== TILE.path) return null;

  for (const [key, rows] of [
    [rest, art.rest],
    [glide, art.glide],
  ] as const) {
    if (!scene.textures.exists(key))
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
  const snail = scene.add
    .image(x, y, rest)
    .setName(art.name)
    .setDepth(entityDepthAt(y + 3, heightTiles * tileSize))
    .setVisible(false);

  return {
    sync(state: Pick<RunState, "elapsedSec" | "phase" | "weather">): void {
      const weather = state.weather.weatherId;
      const visible =
        state.phase === "day" &&
        (weather === "clear" ||
          weather === "light_snow" ||
          weather === "freezing_fog");
      if (snail.visible !== visible) snail.setVisible(visible);
      if (!visible || reducedMotion) return;
      const phase = (state.elapsedSec * Math.PI) / 4;
      snail.x = x + Math.round(Math.sin(phase) * 2);
      const flipX = Math.cos(phase) < 0;
      if (snail.flipX !== flipX) snail.setFlipX(flipX);
      const key = Math.floor(phase * 2) % 2 === 0 ? rest : glide;
      if (snail.texture.key !== key) snail.setTexture(key);
    },
    destroy(): void {
      snail.destroy();
    },
  };
}
