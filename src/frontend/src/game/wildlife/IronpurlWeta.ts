import type { RunState } from "@/core/types";
import art from "@/data/adventureIronpurlWeta.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const frames = ["ironpurl-weta:settled", "ironpurl-weta:hop"] as const;

export function createIronpurlWeta(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.ledge;
  const i = ty * world.widthTiles + tx;
  const { tiles, tileSize, heightTiles } = world;
  if (tiles[i] !== TILE.path || tiles[i + 1] !== TILE.wall) return null;

  for (const [index, key] of frames.entries()) {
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
  const x = (tx + 0.5) * tileSize;
  const y = (ty + 0.6) * tileSize;
  const sprite = scene.add
    .image(x, y, frames[0])
    .setName(art.name)
    .setDepth(entityDepthAt(y, heightTiles * tileSize))
    .setVisible(false);
  const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const weather = state.weather.weatherId;
      const visible =
        state.regionId === art.region &&
        state.phase === "night" &&
        (weather === "clear" || weather === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;
      const beat = motion?.matches ? 0 : state.elapsedSec % 6;
      const outbound = beat - 1.4;
      const inbound = beat - 4.2;
      const hop = outbound >= 0 && outbound < 0.4 ? outbound : inbound;
      const airborne = hop >= 0 && hop < 0.4;
      const arc = airborne ? Math.sin((hop / 0.4) * Math.PI) : 0;
      const stepped = Math.min(1, Math.max(0, outbound / 0.4));
      const returned = Math.min(1, Math.max(0, inbound / 0.4));
      const nextX = x - Math.round(5 * (stepped - returned));
      const nextY = y - Math.round(2 * arc);
      if (sprite.x !== nextX || sprite.y !== nextY)
        sprite.setPosition(nextX, nextY);
      const pose = frames[airborne ? 1 : 0];
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
    },
    destroy: () => sprite.destroy(),
  };
}
