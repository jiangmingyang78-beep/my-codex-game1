import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cellIndex, decodeAtlas } from "./atlas";
import { ATLAS, Biome, LANDMARKS, REGION, Surface } from "./contracts";

const SHA256 = "0d994e23c1b5a9d60c41d63a92a62f4e0bcfe149ab359e8bc70b3731ddaccd9f";
const CELLS = ATLAS.width * ATLAS.height;
const BYTES = 725_760;

const file = readFileSync(new URL("./data/atlas-6047.bin", import.meta.url));
const atlas = decodeAtlas(new Uint8Array(file).buffer);

function inRegion(x: number, y: number): boolean {
  return x >= REGION.x && x < REGION.x + REGION.size && y >= REGION.y && y < REGION.y + REGION.size;
}

function surfaceCounts(include: (x: number, y: number) => boolean): number[] {
  const counts = [0, 0, 0];
  for (let y = 0; y < ATLAS.height; y++) {
    for (let x = 0; x < ATLAS.width; x++) {
      if (include(x, y)) counts[atlas.surface[cellIndex({ x, y })] ?? -1]++;
    }
  }
  return counts;
}

describe("committed atlas", () => {
  it("is the expected file", () => {
    expect(file.length).toBe(BYTES);
    expect(createHash("sha256").update(file).digest("hex")).toBe(SHA256);
  });

  it("has the expected surfaces on the whole map and in the region", () => {
    expect(surfaceCounts(() => true)).toEqual([56_851, 8_418, 79_883]);
    expect(surfaceCounts(inRegion)).toEqual([3_039, 566, 491]);
  });

  it("uses the Water biome exactly on fresh and sea cells", () => {
    const mismatches = atlas.surface.filter(
      (surface, i) => (surface !== Surface.Land) !== (atlas.biome[i] === Biome.Water),
    );
    expect(mismatches.length).toBe(0);
  });

  it.each(Object.entries(LANDMARKS))("has %s on land, in the region, on an even cell", (_, cell) => {
    expect(atlas.surface[cellIndex(cell)]).toBe(Surface.Land);
    expect(inRegion(cell.x, cell.y)).toBe(true);
    expect([cell.x % 2, cell.y % 2]).toEqual([0, 0]);
  });
});

describe("decodeAtlas", () => {
  const withByte = (offset: number, value: number) => {
    const buffer = new ArrayBuffer(BYTES);
    new Uint8Array(buffer)[offset] = value;
    return buffer;
  };

  it.each([0, BYTES - 1, BYTES + 1])("rejects a length of %i bytes", (length) => {
    expect(() => decodeAtlas(new ArrayBuffer(length))).toThrow(/must be 725760 bytes/);
  });

  it("rejects a biome above 12 and a surface above 2", () => {
    expect(() => decodeAtlas(withByte(CELLS * 2 + 5, 13))).toThrow(/biome 13 at cell 5/);
    expect(() => decodeAtlas(withByte(CELLS * 3 + 7, 3))).toThrow(/surface 3 at cell 7/);
  });

  it("reads heights as signed little-endian", () => {
    const buffer = new ArrayBuffer(BYTES);
    new Uint8Array(buffer).set([0x01, 0x02, 0xfe, 0xff]);
    expect([...decodeAtlas(buffer).heightCm.slice(0, 2)]).toEqual([513, -2]);
  });

  it("does not share memory with the input", () => {
    const buffer = new ArrayBuffer(BYTES);
    const decoded = decodeAtlas(buffer);
    new Uint8Array(buffer).fill(1);
    expect([decoded.heightCm[0], decoded.biome[0], decoded.surface[0], decoded.tree[0]]).toEqual([0, 0, 0, 0]);
  });
});

describe("cellIndex", () => {
  it("is row-major", () => {
    expect(cellIndex({ x: 0, y: 0 })).toBe(0);
    expect(cellIndex({ x: 3, y: 2 })).toBe(2 * ATLAS.width + 3);
    expect(cellIndex({ x: ATLAS.width - 1, y: ATLAS.height - 1 })).toBe(CELLS - 1);
  });

  it.each([
    [-1, 0],
    [0, -1],
    [ATLAS.width, 0],
    [0, ATLAS.height],
    [1.5, 0],
    [0, Number.NaN],
    [Number.POSITIVE_INFINITY, 0],
  ])("rejects (%d, %d)", (x, y) => {
    expect(() => cellIndex({ x, y })).toThrow(RangeError);
  });
});
