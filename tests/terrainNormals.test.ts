import assert from "node:assert/strict";
import { it } from "node:test";
import {
  TERRAIN_NORMAL_PRESETS,
  bakeTerrainBaseNormals,
  writeNormal,
} from "@/game/textures/terrainNormalMath.mjs";
import {
  TERRAIN_TILE_SIZE as SIZE,
  bevelTerrainNormal,
  terrainRim,
} from "@/game/textures/terrainTileArt";

const neutral = [128, 128, 255];
const maskSize = SIZE * SIZE;
const center = 8 * SIZE + 8;
const normalized = (rgb: number[]) =>
  Math.abs(Math.hypot(...rgb.map((channel) => channel / 127.5 - 1)) - 1) <
  0.009;

it("encodes unit-length normals and the exact neutral RGB", () => {
  const pixel = new Uint8ClampedArray(3);
  writeNormal(pixel, 0, 0, 0);
  assert.deepEqual([...pixel], neutral);
  for (const [x, y] of [[0.3, 0.4], [-2, -1], [0, 0.7]]) {
    writeNormal(pixel, 0, x, y);
    assert.ok(normalized([...pixel]));
  }
});

it("tilts a one-pixel bevel toward a transparent left, right, top or bottom neighbor", () => {
  for (const [offset, x, y] of [
    [-1, -1, 0],
    [1, 1, 0],
    [-SIZE, 0, 1],
    [SIZE, 0, -1],
  ]) {
    const mask = new Uint8Array(maskSize).fill(255);
    mask[center + offset] = 0;
    const rim = terrainRim(mask, center);
    assert.deepEqual(rim, { x, y });
    assert.equal(terrainRim(mask, center - offset), null);
    assert.ok(rim);
    const ice = new Uint8ClampedArray(neutral);
    const char = new Uint8ClampedArray(neutral);
    const water = new Uint8ClampedArray(neutral);
    bevelTerrainNormal(ice, 0, rim, "ice");
    bevelTerrainNormal(char, 0, rim, "scorched");
    bevelTerrainNormal(water, 0, rim, "water");
    for (const [pixel, direction] of [[ice, 1], [char, 1], [water, -1]] as const) {
      assert.equal(Math.sign(pixel[0] - 128), x * direction || 0);
      assert.equal(Math.sign(pixel[1] - 128), y * direction || 0);
      assert.ok(normalized([...pixel]));
    }
    assert.ok(ice[2] < char[2] && char[2] < water[2]);
  }
  assert.equal(terrainRim(new Uint8Array(maskSize).fill(255), 0), null);
});

it("smooths snow, raises char contrast, keeps water near neutral and adds a diagonal ice fold", () => {
  const rgba = new Uint8ClampedArray(maskSize * 4).fill(255);
  for (let i = 0; i < maskSize; i++) {
    const value = Math.floor(i / SIZE) < SIZE / 2 ? 24 : 56;
    rgba.set([value, value, value, 255], i * 4);
  }
  const sample = (surface: keyof typeof TERRAIN_NORMAL_PRESETS, i: number) =>
    [...bakeTerrainBaseNormals(rgba, SIZE, SIZE, surface).subarray(i * 4, i * 4 + 4)];
  const snow = sample("snow", center);
  const char = sample("scorched", center);
  const water = sample("water", center);
  const ice = sample("ice", center);
  assert.ok(char[1] > snow[1] && snow[1] > water[1] && water[1] > 128);
  assert.equal(water[0], 128);
  assert.ok(water[2] >= 254);
  assert.ok(ice[0] > 128 && ice[1] > 128 && ice[2] < snow[2]);
  assert.deepEqual(sample("snow", center + 3 * SIZE), [...neutral, 255]);
  // Sampling wraps across the repeated tile, so the opposite step faces down.
  assert.ok(sample("snow", 0)[1] < 128);
});
