import { assertInGrid, cellIndex } from "./atlas";
import { ATLAS, type Cell, REGION, SCALE } from "./contracts";

/** A Past tile or Present block, counted from the north-west corner of REGION. */
export type LocalPoint = Readonly<{ x: number; y: number }>;

/** Pointy-top hex in odd-row offset coordinates, as in hex-world. */
export type Hex = Readonly<{ col: number; row: number }>;

function toLocal(cell: Cell): LocalPoint {
  const x = cell.x - REGION.x;
  const y = cell.y - REGION.y;
  assertInGrid(x, y, REGION.size, REGION.size, "cell relative to the region");
  return { x, y };
}

function fromLocal(point: LocalPoint, scale: number, what: string): Cell {
  assertInGrid(point.x, point.y, REGION.size * scale, REGION.size * scale, what);
  return { x: REGION.x + Math.floor(point.x / scale), y: REGION.y + Math.floor(point.y / scale) };
}

export function cellToPastTile(cell: Cell): LocalPoint {
  const { x, y } = toLocal(cell);
  const centre = Math.floor(SCALE.pastTiles / 2);
  return { x: x * SCALE.pastTiles + centre, y: y * SCALE.pastTiles + centre };
}

export function pastTileToCell(tile: LocalPoint): Cell {
  return fromLocal(tile, SCALE.pastTiles, "past tile");
}

export function cellToPresentBlock(cell: Cell): LocalPoint {
  const { x, y } = toLocal(cell);
  return { x: x * SCALE.presentBlocks, y: y * SCALE.presentBlocks };
}

export function presentBlockToCell(block: LocalPoint): Cell {
  return fromLocal(block, SCALE.presentBlocks, "present block");
}

export function cellToHex(cell: Cell): Hex {
  cellIndex(cell);
  return { col: Math.floor(cell.x / SCALE.cellsPerHex), row: Math.floor(cell.y / SCALE.cellsPerHex) };
}

export function hexToCell(hex: Hex): Cell {
  assertInGrid(hex.col, hex.row, ATLAS.width / SCALE.cellsPerHex, ATLAS.height / SCALE.cellsPerHex, "hex");
  return { x: hex.col * SCALE.cellsPerHex, y: hex.row * SCALE.cellsPerHex };
}
