import Phaser from "phaser";
import { SNOW_VARIANT_COUNT, makeSnowVariants } from "./snowVariants";
import { bakeTerrainBaseNormals } from "./terrainNormalMath.mjs";
import { TERRAIN_TILE_SIZE as SIZE } from "./terrainTileArt";

function makeAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE * SNOW_VARIANT_COUNT;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable for snow variants.");
  return { canvas, ctx };
}

/** An additive atlas; the original 16px snow texture and its public key stay intact. */
export function registerSnowVariantTexture(
  scene: Phaser.Scene,
  key: string,
  base: Uint8ClampedArray,
  baseNormal: Uint8ClampedArray | null,
): void {
  const diffuse = makeAtlas();
  const normal = baseNormal ? makeAtlas() : null;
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
  const texture = scene.textures.addCanvas(key, diffuse.canvas);
  if (!texture) throw new Error(`Cannot register snow variants ${key}.`);
  if (normal) texture.setDataSource(normal.canvas);
  for (let frame = 0; frame < SNOW_VARIANT_COUNT; frame++)
    texture.add(frame, 0, frame * SIZE, 0, SIZE, SIZE);
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
