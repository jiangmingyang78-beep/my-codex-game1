import { TILE, type World } from "@/systems/world/worldTypes";
import { TERRAIN_TILE_PALETTE } from "../textures/terrainTileArt";
import { WINTER_TRAIL_PALETTE } from "../textures/worldTexture";

const rgb = (color: string): number => Number.parseInt(color.slice(1), 16);
const GLINT = rgb(TERRAIN_TILE_PALETTE.snow.detail);
const TRAIL_RIM = rgb(WINTER_TRAIL_PALETTE.rim);
const TRAIL_SHOULDER = rgb(WINTER_TRAIL_PALETTE.shoulder);
const TRAIL_BASE = rgb(WINTER_TRAIL_PALETTE.base);

export interface SnowGroundPatch {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function paintGroundAccents(
  ground: HTMLCanvasElement,
  world: World,
  patch: SnowGroundPatch,
  dawn: CanvasRenderingContext2D,
  night: CanvasRenderingContext2D,
): void {
  const { left, top, width, height } = patch;
  const { tileSize: size, tiles, widthTiles, heightTiles } = world;
  dawn.clearRect(0, 0, width, height);
  dawn.drawImage(ground, -left, -top);
  const snow = dawn.getImageData(0, 0, width, height);
  const road = night.createImageData(width, height);
  const a = snow.data;
  const b = road.data;
  for (let y = 0; y < height; y++) {
    const ty = Math.floor((top + y) / size);
    for (let start = 0; start < width; start += size) {
      const tx = (left + start) / size;
      const tile =
        tx >= 0 && tx < widthTiles && ty >= 0 && ty < heightTiles
          ? tiles[ty * widthTiles + tx]
          : undefined;
      const snowTile = tile === TILE.snow || tile === TILE.tree;
      const end = (y * width + Math.min(width, start + size)) * 4;
      for (let i = (y * width + start) * 4; i < end; i += 4) {
        a[i + 3] = 0;
        if (!snowTile && tile !== TILE.path) continue;
        const pixel = (a[i] << 16) | (a[i + 1] << 8) | a[i + 2];
        if (snowTile && pixel === GLINT) {
          a[i] = 224;
          a[i + 1] = 204;
          a[i + 2] = 236;
          a[i + 3] = 255;
        } else if (tile === TILE.path && pixel === TRAIL_RIM) {
          b[i] = 232;
          b[i + 1] = 245;
          b[i + 2] = 255;
          b[i + 3] = 255;
        } else if (
          tile === TILE.path &&
          (pixel === TRAIL_SHOULDER || pixel === TRAIL_BASE)
        ) {
          const shoulder = pixel === TRAIL_SHOULDER;
          b[i] = shoulder ? 153 : 123;
          b[i + 1] = shoulder ? 177 : 132;
          b[i + 2] = shoulder ? 199 : 149;
          b[i + 3] = shoulder ? 235 : 192;
        }
      }
    }
  }
  dawn.putImageData(snow, 0, 0);
  night.putImageData(road, 0, 0);
}
