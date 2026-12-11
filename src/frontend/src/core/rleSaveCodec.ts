import {
  CHUNK_CELLS,
  CHUNK_SIZE,
  chunkCell,
  chunkCoordinate,
  chunkKey,
} from "./dirtyChunkManager";
import { isRecord } from "./saveMigration";

export type PackedChunk = readonly [
  x: number,
  y: number,
  runs: readonly number[],
];
export type WorldLayers = Partial<
  Record<
    "terrain" | "elements" | "water" | "explored" | "chemistry",
    readonly PackedChunk[]
  >
>;
const layerNames = [
  "terrain",
  "elements",
  "water",
  "explored",
  "chemistry",
] as const;
const maxChunks = 8192;
const maxGridCells = 1024 * 1024;

export function encodeRle(source: ArrayLike<number>): number[] {
  const runs: number[] = [];
  let previous = 0;
  let count = 0;
  for (let i = 0; i < source.length; i++) {
    const value = source[i];
    if (count && value !== previous) {
      runs.push(previous, count);
      count = 0;
    }
    previous = value;
    count++;
  }
  if (count) runs.push(previous, count);
  return runs;
}

function validateRuns(
  raw: unknown,
  size: number,
  max: number,
): asserts raw is number[] {
  if (!Array.isArray(raw) || raw.length % 2 || raw.length > size * 2)
    throw new Error("invalid_rle");
  let length = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const value = raw[i];
    const count = raw[i + 1];
    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value > max ||
      (max === 255 && !Number.isInteger(value)) ||
      !Number.isSafeInteger(count) ||
      count <= 0 ||
      length + count > size
    )
      throw new Error("invalid_rle");
    length += count;
  }
  if (length !== size) throw new Error("invalid_rle");
}

export function decodeRle(raw: unknown, size: number): Uint8Array {
  if (!Number.isSafeInteger(size) || size < 0 || size > maxGridCells)
    throw new Error("invalid_grid_size");
  validateRuns(raw, size, 255);
  const buffer = new Uint8Array(size);
  let index = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const end = index + raw[i + 1];
    buffer.fill(raw[i], index, end);
    index = end;
  }
  return buffer;
}

/** Chunked sparse planes. Zero is the implicit value of an absent tile. */
export function packSparse(
  rows: Iterable<readonly number[]>,
  planes = 1,
): PackedChunk[] {
  const chunks = new Map<number | string, [number, number, Float64Array]>();
  for (const [x, y, ...values] of rows) {
    const cx = chunkCoordinate(x);
    const cy = chunkCoordinate(y);
    const key = chunkKey(cx, cy);
    let chunk = chunks.get(key);
    if (!chunk) {
      chunk = [cx, cy, new Float64Array(CHUNK_CELLS * planes)];
      chunks.set(key, chunk);
    }
    chunk[2].set(values, chunkCell(x, y) * planes);
  }
  return Array.from(chunks.values(), ([x, y, values]) => [
    x,
    y,
    encodeRle(values),
  ]);
}

export function* unpackSparse(
  chunks: readonly PackedChunk[],
  planes = 1,
): Iterable<number[]> {
  const size = CHUNK_CELLS * planes;
  const buffer = new Float64Array(size);
  for (const [cx, cy, runs] of chunks) {
    let at = 0;
    for (let i = 0; i < runs.length; i += 2) {
      const end = at + runs[i + 1];
      buffer.fill(runs[i], at, end);
      at = end;
    }
    for (let i = 0; i < CHUNK_CELLS; i++) {
      const values = buffer.subarray(i * planes, (i + 1) * planes);
      if (values.some((v) => v > 0))
        yield [
          cx * CHUNK_SIZE + (i % CHUNK_SIZE),
          cy * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE),
          ...values,
        ];
    }
  }
}

function validateLayers(value: unknown): asserts value is WorldLayers {
  if (!isRecord(value)) throw new Error("invalid_world_grid");
  for (const key of Object.keys(value)) {
    if (!layerNames.includes(key as (typeof layerNames)[number]))
      throw new Error("invalid_world_grid");
  }
  for (const key of layerNames) {
    const entries = value[key];
    if (entries === undefined) continue;
    if (!Array.isArray(entries) || entries.length > maxChunks)
      throw new Error("invalid_world_grid");
    const seen = new Set<number | string>();
    for (const chunk of entries) {
      if (
        !Array.isArray(chunk) ||
        chunk.length !== 3 ||
        !Number.isSafeInteger(chunk[0]) ||
        !Number.isSafeInteger(chunk[1]) ||
        Math.abs(chunk[0]) >= 0x2000000 ||
        Math.abs(chunk[1]) >= 0x2000000
      )
        throw new Error("invalid_world_grid");
      const id = chunkKey(chunk[0], chunk[1]);
      if (seen.has(id)) throw new Error("invalid_world_grid");
      seen.add(id);
      validateRuns(
        chunk[2],
        CHUNK_CELLS * (key === "elements" ? 3 : key === "chemistry" ? 6 : 1),
        key === "elements" || key === "chemistry" ? 120 : 255,
      );
    }
  }
}

export function saveChecksum(data: unknown): string {
  const serialized = JSON.stringify(data, saveReplacer);
  let hash = 0x811c9dc5;
  for (let i = 0; i < serialized.length; i++)
    hash = Math.imul(hash ^ serialized.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export const saveReplacer = (_key: string, value: unknown) =>
  value instanceof Set ? [...value] : value;

export function serializeWorld<T extends object>(
  dynamic: T,
  layers: WorldLayers,
) {
  return {
    ...dynamic,
    worldGrid: { schemaVersion: 1, layers, checksum: saveChecksum(layers) },
  };
}

export function deserializeWorld(raw: unknown): WorldLayers {
  if (raw === undefined) return {};
  if (
    !isRecord(raw) ||
    raw.schemaVersion !== 1 ||
    typeof raw.checksum !== "string"
  )
    throw new Error("invalid_world_grid");
  validateLayers(raw.layers);
  if (raw.checksum !== saveChecksum(raw.layers))
    throw new Error("checksum_mismatch");
  return raw.layers;
}
