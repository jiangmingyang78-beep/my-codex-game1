import { ATLAS, type Atlas, Biome, type Cell, Surface } from "./contracts";

const CELLS = ATLAS.width * ATLAS.height;

/** Int16 height, then one byte each of biome, surface and tree per cell. */
const ATLAS_BYTES = CELLS * 5;

/** Throws unless (x, y) is a whole-number position inside a width × height grid. */
export function assertInGrid(x: number, y: number, width: number, height: number, what: string): void {
  if (!(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < width && y < height)) {
    throw new RangeError(`${what} (${x}, ${y}) is not inside ${width}×${height}`);
  }
}

export function cellIndex(cell: Cell): number {
  assertInGrid(cell.x, cell.y, ATLAS.width, ATLAS.height, "cell");
  return cell.y * ATLAS.width + cell.x;
}

function assertAtMost(values: Uint8Array, max: number, what: string): void {
  const index = values.findIndex((value) => value > max);
  if (index >= 0) throw new Error(`atlas ${what} ${values[index]} at cell ${index} is above ${max}`);
}

export function decodeAtlas(buffer: ArrayBuffer): Atlas {
  if (buffer.byteLength !== ATLAS_BYTES) {
    throw new Error(`atlas must be ${ATLAS_BYTES} bytes, got ${buffer.byteLength}`);
  }
  const view = new DataView(buffer);
  const heightCm = new Int16Array(CELLS);
  for (let i = 0; i < CELLS; i++) heightCm[i] = view.getInt16(i * 2, true);

  const bytes = new Uint8Array(buffer.slice(CELLS * 2));
  const biome = bytes.subarray(0, CELLS);
  const surface = bytes.subarray(CELLS, CELLS * 2);
  const tree = bytes.subarray(CELLS * 2);
  assertAtMost(biome, Biome.Water, "biome");
  assertAtMost(surface, Surface.Sea, "surface");
  return { heightCm, biome, surface, tree };
}
