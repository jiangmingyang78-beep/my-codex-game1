import assert from "node:assert/strict";
import { it } from "node:test";
import { paintTerrainBase } from "@/game/textures/terrainBasePaint";
import {
  TERRAIN_TILE_PALETTE,
  TERRAIN_TILE_SIZE as SIZE,
  terrainRimColor,
} from "@/game/textures/terrainTileArt";

const hex = (pixels: Uint8ClampedArray, i: number) =>
  `#${[...pixels.subarray(i * 4, i * 4 + 3)]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;

it("paints opaque base tiles from the locked surface palette, mostly in the base tone", () => {
  for (const surface of ["snow", "scorched", "water", "ice"] as const) {
    const palette = TERRAIN_TILE_PALETTE[surface];
    const allowed = new Set<string>(Object.values(palette));
    const pixels = paintTerrainBase(surface);
    let base = 0;
    for (let i = 0; i < SIZE * SIZE; i++) {
      assert.ok(allowed.has(hex(pixels, i)), `${surface} ${hex(pixels, i)}`);
      assert.equal(pixels[i * 4 + 3], 255);
      base += Number(hex(pixels, i) === palette.base);
    }
    assert.ok(base > (SIZE * SIZE) / 2, `${surface} base share ${base}`);
    assert.deepEqual(paintTerrainBase(surface), pixels);
  }
});

it("lights raised rims on the top-left and sunken water on the bottom-right", () => {
  const color = (hexValue: string) =>
    [16, 8, 0].map((shift) => (Number.parseInt(hexValue.slice(1), 16) >> shift) & 255);
  const { ice, water } = TERRAIN_TILE_PALETTE;
  assert.deepEqual(terrainRimColor("ice", { x: -1, y: 1 }), color(ice.rimLight));
  assert.deepEqual(terrainRimColor("ice", { x: 1, y: -1 }), color(ice.rim));
  assert.deepEqual(terrainRimColor("ice", { x: 1, y: 1 }), color(ice.rim));
  assert.deepEqual(terrainRimColor("water", { x: 1, y: -1 }), color(water.rimLight));
  assert.deepEqual(terrainRimColor("water", { x: 0, y: 1 }), color(water.rim));
});
