import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { makeSnowVariants, snowVariantAt } from "@/game/textures/snowVariants";
import { bakeTerrainBaseNormals } from "@/game/textures/terrainNormalMath.mjs";

const { palette, rows } = JSON.parse(
  readFileSync("docs/art/terrain-masters/tiles.json", "utf8"),
).tiles.snow;
const rgba = (color: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16)).concat(255);
const base = Uint8ClampedArray.from(
  rows
    .join("")
    .split("")
    .flatMap((symbol: string) => rgba(palette[symbol])),
);

it("preserves source pixels, palette and border while providing quieter snow and four distinct interiors", () => {
  const original = base.slice();
  const variants = makeSnowVariants(base);
  assert.equal(variants.length, 4);
  assert.deepEqual(variants[0], original);
  assert.equal(
    new Set(variants.map((pixels) => Buffer.from(pixels).toString("hex"))).size,
    4,
  );
  const allowed = new Set(
    Object.values(palette).map((color) => rgba(color as string).join(",")),
  );
  for (const pixels of variants) {
    for (let i = 0; i < 256; i++) {
      const pixel = pixels.subarray(i * 4, i * 4 + 4);
      assert.ok(allowed.has(pixel.join(",")));
      const x = i % 16,
        y = Math.floor(i / 16);
      if (x < 2 || x > 13 || y < 2 || y > 13)
        assert.deepEqual(pixel, original.subarray(i * 4, i * 4 + 4));
    }
    const normals = bakeTerrainBaseNormals(pixels, 16, 16, "snow");
    assert.equal(normals.length, pixels.length);
    assert.ok(normals.every((channel, i) => i % 4 !== 3 || channel === 255));
  }
  assert.deepEqual(base, original);
  assert.ok(variants[3].every((channel, i) => channel === base[i % 4]));
});

it("selects stable variants per seed and signed coordinate without a short repeating grid", () => {
  const sample = (seed: number) =>
    Array.from({ length: 1024 }, (_, i) =>
      snowVariantAt((i % 32) - 16, Math.floor(i / 32) - 16, seed),
    );
  const first = sample(42);
  assert.deepEqual(sample(42), first);
  assert.deepEqual(sample(42 + 2 ** 32), first);
  const second = sample(43);
  assert.ok(first.filter((frame, i) => frame !== second[i]).length > 600);
  for (let frame = 0; frame < 4; frame++) {
    const share = first.filter((value) => value === frame).length;
    assert.ok(share > 180 && share < 340, `frame ${frame}: ${share}`);
  }
  for (const period of [1, 2, 4, 8, 16])
    assert.ok(
      first.some(
        (frame, i) =>
          frame !==
          snowVariantAt((i % 32) - 16 + period, Math.floor(i / 32) - 16, 42),
      ),
    );
});
