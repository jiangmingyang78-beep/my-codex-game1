import { describe, expect, it } from "vitest";
import { ATLAS, LANDMARKS, REGION } from "./contracts";
import {
  cellToHex,
  cellToPastTile,
  cellToPresentBlock,
  hexToCell,
  pastTileToCell,
  presentBlockToCell,
} from "./coords";

const regionCells = Array.from({ length: REGION.size * REGION.size }, (_, i) => ({
  x: REGION.x + (i % REGION.size),
  y: REGION.y + Math.floor(i / REGION.size),
}));

describe("landmark conversions", () => {
  it.each([
    ["camp", { x: 67, y: 109 }, { x: 44, y: 72 }, { col: 173, row: 90 }],
    ["lighthouse", { x: 175, y: 85 }, { x: 116, y: 56 }, { col: 191, row: 86 }],
    ["ancient_tree", { x: 55, y: 145 }, { x: 36, y: 96 }, { col: 171, row: 96 }],
  ] as const)("converts %s", (id, tile, block, hex) => {
    expect(cellToPastTile(LANDMARKS[id])).toEqual(tile);
    expect(cellToPresentBlock(LANDMARKS[id])).toEqual(block);
    expect(cellToHex(LANDMARKS[id])).toEqual(hex);
  });
});

describe("round trips", () => {
  it("returns every region cell from the Past and the Present", () => {
    for (const cell of regionCells) {
      expect(pastTileToCell(cellToPastTile(cell))).toEqual(cell);
      expect(presentBlockToCell(cellToPresentBlock(cell))).toEqual(cell);
    }
  });

  it.each([
    ["past tile", pastTileToCell, 3],
    ["present block", presentBlockToCell, 2],
  ] as const)("maps every %s to a region cell, evenly", (_, toCell, scale) => {
    const counts = new Map<string, number>();
    for (let y = 0; y < REGION.size * scale; y++) {
      for (let x = 0; x < REGION.size * scale; x++) {
        const cell = toCell({ x, y });
        counts.set(`${cell.x},${cell.y}`, (counts.get(`${cell.x},${cell.y}`) ?? 0) + 1);
      }
    }
    expect(counts.size).toBe(regionCells.length);
    expect(new Set(counts.values())).toEqual(new Set([scale * scale]));
  });

  it("returns every hex on the map", () => {
    for (let row = 0; row < ATLAS.height / 2; row++) {
      for (let col = 0; col < ATLAS.width / 2; col++) {
        expect(cellToHex(hexToCell({ col, row }))).toEqual({ col, row });
      }
    }
  });

  it("puts all four cells of a hex in that hex", () => {
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      expect(cellToHex({ x, y })).toEqual({ col: 0, row: 0 });
    }
  });
});

describe("out of range", () => {
  const west = REGION.x - 1;
  const east = REGION.x + REGION.size;
  const north = REGION.y - 1;
  const south = REGION.y + REGION.size;

  it.each([
    [west, REGION.y],
    [east, REGION.y],
    [REGION.x, north],
    [REGION.x, south],
    [REGION.x + 0.5, REGION.y],
    [REGION.x, Number.NaN],
  ])("rejects cell (%d, %d) for the Past and the Present", (x, y) => {
    expect(() => cellToPastTile({ x, y })).toThrow(RangeError);
    expect(() => cellToPresentBlock({ x, y })).toThrow(RangeError);
  });

  it.each([
    [-1, 0],
    [0, -1],
    [0.5, 0],
    [0, Number.NaN],
  ])("rejects local point (%d, %d)", (x, y) => {
    expect(() => pastTileToCell({ x, y })).toThrow(RangeError);
    expect(() => presentBlockToCell({ x, y })).toThrow(RangeError);
  });

  it("rejects the first point past the far edge", () => {
    expect(() => pastTileToCell({ x: REGION.size * 3, y: 0 })).toThrow(RangeError);
    expect(() => presentBlockToCell({ x: 0, y: REGION.size * 2 })).toThrow(RangeError);
  });

  it("rejects cells and hexes off the map", () => {
    expect(() => cellToHex({ x: ATLAS.width, y: 0 })).toThrow(RangeError);
    expect(() => cellToHex({ x: 0, y: 1.5 })).toThrow(RangeError);
    for (const hex of [{ col: -1, row: 0 }, { col: 224, row: 0 }, { col: 0, row: 162 }, { col: 0.5, row: 0 }]) {
      expect(() => hexToCell(hex)).toThrow(RangeError);
    }
  });
});
