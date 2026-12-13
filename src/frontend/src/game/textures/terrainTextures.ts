import {
  DUAL_MASK_COUNT,
  DUAL_OVERLAYS,
  type DualSurface,
} from "@/systems/world/dualGrid";
import Phaser from "phaser";
import { light2DEnabled } from "./registerTextures";
import { SNOW_VARIANT_COUNT, makeSnowVariants } from "./snowVariants";
import { staticCanvasTexture } from "./staticCanvasTexture";
import { paintTerrainBase } from "./terrainBasePaint";
import { bakeTerrainBaseNormals } from "./terrainNormalMath.mjs";
import {
  TERRAIN_TILE_SIZE as SIZE,
  bevelTerrainNormal,
  drawTerrainEmbers,
  isTerrainMaskPixel,
  terrainRim,
  terrainRimColor,
} from "./terrainTileArt";

function makeSnowAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE * SNOW_VARIANT_COUNT;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable for snow variants.");
  return { canvas, ctx };
}

function registerSnowVariantTexture(
  scene: Phaser.Scene,
  key: string,
  base: Uint8ClampedArray,
  baseNormal: Uint8ClampedArray | null,
): void {
  const diffuse = makeSnowAtlas();
  const normal = baseNormal ? makeSnowAtlas() : null;
  makeSnowVariants(base).forEach((pixels, frame) => {
    const image = diffuse.ctx.createImageData(SIZE, SIZE);
    image.data.set(pixels);
    diffuse.ctx.putImageData(image, frame * SIZE, 0);
    if (normal) {
      const normals = normal.ctx.createImageData(SIZE, SIZE);
      normals.data.set(
        frame === 0 && baseNormal
          ? baseNormal
          : bakeTerrainBaseNormals(pixels, SIZE, SIZE, "snow"),
      );
      normal.ctx.putImageData(normals, frame * SIZE, 0);
    }
  });
  const texture = staticCanvasTexture(scene.textures, key, diffuse.canvas);
  if (!texture) throw new Error(`Cannot register snow variants ${key}.`);
  if (normal) texture.setDataSource(normal.canvas);
  for (let frame = 0; frame < SNOW_VARIANT_COUNT; frame++)
    texture.add(frame, 0, frame * SIZE, 0, SIZE, SIZE);
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export const TERRAIN_TEXTURE = {
  snow: "terrain-snow",
  snowVariants: "terrain-snow-variants",
  transitions: "terrain-transitions",
  embers: "terrain-embers",
} as const;

type TileSource = HTMLCanvasElement | HTMLImageElement;
export type TerrainBaseSources = Partial<Record<DualSurface, TileSource>>;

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
    const image = ctx.createImageData(SIZE, SIZE);
    image.data.set(paintTerrainBase(surface));
    ctx.putImageData(image, 0, 0);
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
    masks.forEach((mask, frame) => {
      const image = atlas.ctx.createImageData(SIZE, SIZE);
      const normalImage = normalAtlas?.ctx.createImageData(SIZE, SIZE);
      const output = image.data;
      const normalOutput = normalImage?.data;
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const p = i * 4;
        const rim = terrainRim(mask, i);
        output.set(
          rim ? terrainRimColor(surface, rim) : pixels.subarray(p, p + 3),
          p,
        );
        output[p + 3] = mask[i];
        if (normal && normalOutput) {
          normalOutput.set(normal.subarray(p, p + 3), p);
          normalOutput[p + 3] = mask[i];
          if (rim) bevelTerrainNormal(normalOutput, p, rim, surface);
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
  const snowTexture = staticCanvasTexture(
    textures,
    TERRAIN_TEXTURE.snow,
    snow.canvas,
  );
  const snowNormal = lit
    ? baseNormal("snow", snow.pixels, normalSources.snow)
    : null;
  if (lit && snowTexture) {
    const { canvas, ctx } = canvas2d(SIZE, SIZE);
    const image = ctx.createImageData(SIZE, SIZE);
    if (snowNormal) image.data.set(snowNormal);
    ctx.putImageData(image, 0, 0);
    snowTexture.setDataSource(canvas);
  }
  snowTexture?.setFilter(nearest);
  registerSnowVariantTexture(
    scene,
    TERRAIN_TEXTURE.snowVariants,
    snow.pixels,
    snowNormal,
  );
  for (const [key, canvas, normal] of [
    [TERRAIN_TEXTURE.transitions, atlas.canvas, normalAtlas?.canvas],
    [TERRAIN_TEXTURE.embers, embers.canvas],
  ] as const) {
    const texture = staticCanvasTexture(textures, key, canvas);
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
