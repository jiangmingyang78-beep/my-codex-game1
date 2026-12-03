import { SIZE, hash } from "./config.js";
import { tone } from "./terrainSprites.js";

export function tileInViewport(x, y, camera) {
  return (
    x < camera.x + 384 &&
    x + SIZE > camera.x &&
    y < camera.y + 224 &&
    y + SIZE > camera.y
  );
}

export function tileTuft(biome, tx, ty) {
  if (!biome || biome.floor === 3 || hash(tx, ty, 41) <= 0.38) return null;
  return {
    x: tx * SIZE + Math.floor(hash(tx, ty, 42) * 9) - 3,
    y: ty * SIZE + Math.floor(hash(tx, ty, 43) * 6) + 3,
    color: hash(tx, ty, 44) > 0.5 ? tone(biome.detail, 0.12) : biome.detail,
  };
}
