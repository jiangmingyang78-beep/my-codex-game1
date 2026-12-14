import type { RunState } from "@/core/types";
import art from "@/data/adventureSnowSpringtails.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const texture = "snow-springtail";
const cycle = 3.8;
const jump = 0.42;

export function createSnowSpringtails(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tile;
  const { widthTiles, heightTiles, tileSize } = world;
  if (world.tiles[ty * widthTiles + tx] !== TILE.snow) return null;
  if (!scene.textures.exists(texture)) {
    registerCanvasTexture(
      scene,
      texture,
      gen.generate({
        key: texture,
        pattern: art.frame.join("\n"),
        palette: art.palette,
        refine: false,
      }),
    );
  }

  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.5) * tileSize;
  const anchors = art.offsets.map(([, dy]) => y + dy);
  const sprites = art.offsets.map(([dx], index) => {
    const at = anchors[index];
    return scene.add
      .image(x + dx, at, texture)
      .setName(art.name)
      .setOrigin(0.5, 1)
      .setDepth(entityDepthAt(at, heightTiles * tileSize))
      .setVisible(false);
  });
  const motion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

  return {
    sync(state: RunState) {
      const visible =
        state.regionId === art.region &&
        state.phase === "day" &&
        state.weather.weatherId === "clear";
      for (let index = 0; index < sprites.length; index++) {
        const sprite = sprites[index];
        if (sprite.visible !== visible) sprite.setVisible(visible);
        if (!visible) continue;
        const phase = (state.elapsedSec + index * 0.85) % cycle;
        const rise =
          !motion.matches && phase < jump
            ? Math.round(4 * Math.sin((Math.PI * phase) / jump))
            : 0;
        const nextY = anchors[index] - rise;
        if (sprite.y !== nextY) sprite.setY(nextY);
      }
    },
    destroy() {
      for (const sprite of sprites) sprite.destroy();
    },
  };
}
