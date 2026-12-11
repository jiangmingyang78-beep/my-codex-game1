import {
  CHUNK_CELLS,
  chunkCell,
  chunkCoordinate,
  chunkKey,
} from "./dirtyChunkManager";

type LightChunk = { readonly levels: Uint8Array; count: number };

export class ChunkLightLevels {
  private readonly chunks = new Map<number | string, LightChunk>();
  private readonly free: Uint8Array[] = [];

  private lastX = Number.NaN;
  private lastY = Number.NaN;
  private last?: LightChunk;

  get(x: number, y: number): number {
    const cx = chunkCoordinate(x);
    const cy = chunkCoordinate(y);
    if (cx !== this.lastX || cy !== this.lastY) {
      this.lastX = cx;
      this.lastY = cy;
      this.last = this.chunks.get(chunkKey(cx, cy));
    }
    return this.last?.levels[chunkCell(x, y)] ?? 0;
  }

  set(x: number, y: number, level: number): boolean {
    const cx = chunkCoordinate(x);
    const cy = chunkCoordinate(y);
    const key = chunkKey(cx, cy);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      if (!level) return false;
      chunk = {
        levels: this.free.pop() ?? new Uint8Array(CHUNK_CELLS),
        count: 0,
      };
      this.chunks.set(key, chunk);
      if (cx === this.lastX && cy === this.lastY) this.last = chunk;
    }
    const index = chunkCell(x, y);
    const previous = chunk.levels[index];
    if (previous === level) return false;
    chunk.levels[index] = level;
    chunk.count += Number(level > 0) - Number(previous > 0);
    if (!chunk.count) {
      this.chunks.delete(key);
      if (chunk === this.last) this.last = undefined;
      if (this.free.length < 64) this.free.push(chunk.levels);
    }
    return true;
  }

  clear(): void {
    for (const { levels } of this.chunks.values()) {
      if (this.free.length === 64) break;
      levels.fill(0);
      this.free.push(levels);
    }
    this.chunks.clear();
    this.last = undefined;
  }
}
