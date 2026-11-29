import {
  DUAL_MASK_COUNT,
  DUAL_OVERLAYS,
  type DualSurface,
} from "@/systems/world/dualGrid";
import Phaser from "phaser";
import { light2DEnabled } from "./registerTextures";
import { bakeTerrainBaseNormals } from "./terrainNormalMath.mjs";
import {
  TERRAIN_TILE_SIZE as SIZE,
  TERRAIN_TILE_PALETTE,
  bevelTerrainNormal,
  drawTerrainEmbers,
  isTerrainMaskPixel,
  terrainRim,
} from "./terrainTileArt";

export const TERRAIN_TEXTURE = {
  snow: "terrain-snow",
  transitions: "terrain-transitions",
  embers: "terrain-embers",
} as const;

type TileSource = HTMLCanvasElement | HTMLImageElement;
export type TerrainBaseSources = Partial<Record<DualSurface, TileSource>>;

const DETAILS = {
  snow: [
    [4, 3, 3],
    [10, 7, 2],
    [3, 12, 2],
    [11, 13, 3],
  ],
  scorched: [
    [3, 4, 3],
    [5, 5, 2],
    [6, 6, 2],
    [11, 6, 2],
    [10, 7, 2],
    [6, 11, 2],
    [5, 12, 2],
    [7, 13, 3],
  ],
  water: [
    [3, 4, 5],
    [9, 7, 5],
    [5, 10, 6],
    [2, 13, 3],
  ],
  ice: [
    [3, 3, 2],
    [4, 4, 2],
    [5, 5, 2],
    [6, 6, 2],
    [10, 9, 2],
    [11, 10, 2],
    [12, 11, 2],
  ],
} satisfies Record<DualSurface, number[][]>;

function canvas2d(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable for terrain textures.");
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function isTileSize(source: TileSource): boolean {
  return source instanceof HTMLCanvasElement
    ? source.width === SIZE && source.height === SIZE
    : source.naturalWidth === SIZE && source.naturalHeight === SIZE;
}

const isOpaque = (pixels: Uint8ClampedArray): boolean =>
  pixels.every((value, i) => i % 4 !== 3 || value === 255);

function makeBase(
  surface: DualSurface,
  source?: TerrainBaseSources[DualSurface],
) {
  const { canvas, ctx } = canvas2d(SIZE, SIZE);
  if (source) {
    if (!isTileSize(source))
      throw new Error(`Terrain base ${surface} must be ${SIZE}×${SIZE} px.`);
    ctx.drawImage(source, 0, 0);
  } else {
    const palette = TERRAIN_TILE_PALETTE[surface];
    ctx.fillStyle = palette.base;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = palette.detail;
    for (const [x, y, width] of DETAILS[surface]) ctx.fillRect(x, y, width, 1);
  }
  const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data;
  if (!isOpaque(pixels))
    throw new Error(`Terrain base ${surface} must be opaque.`);
  return { canvas, pixels };
}

function sharedMasks(): Uint8Array[] {
  return Array.from({ length: DUAL_MASK_COUNT }, (_, mask) =>
    Uint8Array.from({ length: SIZE * SIZE }, (_, i) =>
      isTerrainMaskPixel(mask, i % SIZE, Math.floor(i / SIZE)) ? 255 : 0,
    ),
  );
}

function baseNormal(
  surface: DualSurface,
  diffuse: Uint8ClampedArray,
  source?: TileSource,
): Uint8ClampedArray {
  if (source && isTileSize(source)) {
    const { ctx } = canvas2d(SIZE, SIZE);
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data;
    if (isOpaque(pixels)) return pixels;
  }
  return bakeTerrainBaseNormals(diffuse, SIZE, SIZE, surface);
}

/** Supplies optional opaque 16px diffuse and normal sources before the atlas bake. */
export function registerTerrainTextures(
  scene: Phaser.Scene,
  sources: TerrainBaseSources = {},
  normalSources: TerrainBaseSources = {},
): void {
  const textures = scene.textures;
  if (textures.exists(TERRAIN_TEXTURE.transitions)) return;
  const masks = sharedMasks();
  const width = SIZE * DUAL_MASK_COUNT;
  const height = SIZE * DUAL_OVERLAYS.length;
  const atlas = canvas2d(width, height);
  const lit = light2DEnabled(scene);
  const normalAtlas = lit ? canvas2d(width, height) : null;
  DUAL_OVERLAYS.forEach((surface, layer) => {
    const { pixels } = makeBase(surface, sources[surface]);
    const normal = lit
      ? baseNormal(surface, pixels, normalSources[surface])
      : null;
    const rgb = Number.parseInt(TERRAIN_TILE_PALETTE[surface].rim.slice(1), 16);
    masks.forEach((mask, frame) => {
      const image = atlas.ctx.createImageData(SIZE, SIZE);
      const normalImage = normalAtlas?.ctx.createImageData(SIZE, SIZE);
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const p = i * 4;
        const rim = terrainRim(mask, i);
        if (rim) {
          image.data[p] = rgb >> 16;
          image.data[p + 1] = (rgb >> 8) & 255;
          image.data[p + 2] = rgb & 255;
        } else {
          image.data.set(pixels.subarray(p, p + 3), p);
        }
        image.data[p + 3] = mask[i];
        if (normal && normalImage) {
          normalImage.data.set(normal.subarray(p, p + 3), p);
          normalImage.data[p + 3] = mask[i];
          if (rim) bevelTerrainNormal(normalImage.data, p, rim, surface);
        }
      }
      const x = frame * SIZE;
      const y = layer * SIZE;
      atlas.ctx.putImageData(image, x, y);
      if (normalImage) normalAtlas?.ctx.putImageData(normalImage, x, y);
    });
  });
  const snow = makeBase("snow", sources.snow);
  const embers = canvas2d(SIZE * 2, SIZE);
  for (const [frame, surface] of (["scorched", "burning"] as const).entries()) {
    drawTerrainEmbers(
      surface,
      (color, x, y, w, h) => {
        embers.ctx.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
        embers.ctx.fillRect(x, y, w, h);
      },
      (frame + 0.5) * SIZE,
      SIZE / 2,
    );
  }
  const nearest = Phaser.Textures.FilterMode.NEAREST;
  const snowTexture = textures.addCanvas(TERRAIN_TEXTURE.snow, snow.canvas);
  if (lit && snowTexture) {
    const { canvas, ctx } = canvas2d(SIZE, SIZE);
    const image = ctx.createImageData(SIZE, SIZE);
    image.data.set(baseNormal("snow", snow.pixels, normalSources.snow));
    ctx.putImageData(image, 0, 0);
    snowTexture.setDataSource(canvas);
  }
  snowTexture?.setFilter(nearest);
  for (const [key, canvas, normal] of [
    [TERRAIN_TEXTURE.transitions, atlas.canvas, normalAtlas?.canvas],
    [TERRAIN_TEXTURE.embers, embers.canvas],
  ] as const) {
    const texture = textures.addCanvas(key, canvas);
    if (!texture) throw new Error(`Cannot register terrain texture ${key}.`);
    if (normal) texture.setDataSource(normal);
    let frame = 0;
    for (let y = 0; y < canvas.height; y += SIZE) {
      for (let x = 0; x < canvas.width; x += SIZE) {
        texture.add(frame++, 0, x, y, SIZE, SIZE);
      }
    }
    texture.setFilter(nearest);
  }
}
