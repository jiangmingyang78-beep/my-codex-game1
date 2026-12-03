import {
  CHUNK_CELLS,
  chunkCell,
  chunkCoordinate,
  chunkKey,
} from "./dirtyChunkManager";
import { type PackedChunk, decodeRle, encodeRle } from "./rleSaveCodec";

type FogChunk = {
  x: number;
  y: number;
  cells: Uint8Array;
  saved?: PackedChunk;
};

export class WorldExploration {
  private readonly chunks = new Map<number | string, FogChunk>();
  private lastX = Number.NaN;
  private lastY = Number.NaN;
  revision = 0;

  has(x: number, y: number): boolean {
    return (
      this.chunks.get(chunkKey(chunkCoordinate(x), chunkCoordinate(y)))?.cells[
        chunkCell(x, y)
      ] === 1
    );
  }

  reveal(x: number, y: number): void {
    if (x === this.lastX && y === this.lastY) return;
    this.lastX = x;
    this.lastY = y;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dy * dy > 9) continue;
        const tx = x + dx;
        const ty = y + dy;
        const cx = chunkCoordinate(tx);
        const cy = chunkCoordinate(ty);
        const key = chunkKey(cx, cy);
        let chunk = this.chunks.get(key);
        if (!chunk) {
          chunk = { x: cx, y: cy, cells: new Uint8Array(CHUNK_CELLS) };
          this.chunks.set(key, chunk);
        }
        const i = chunkCell(tx, ty);
        if (chunk.cells[i]) continue;
        chunk.cells[i] = 1;
        chunk.saved = undefined;
        this.revision++;
      }
    }
  }

  save(): PackedChunk[] {
    const output: PackedChunk[] = [];
    for (const chunk of this.chunks.values()) {
      chunk.saved ??= [chunk.x, chunk.y, encodeRle(chunk.cells)];
      output.push(chunk.saved);
    }
    return output;
  }

  restore(saved: readonly PackedChunk[]): void {
    for (const [x, y, runs] of saved)
      this.chunks.set(chunkKey(x, y), {
        x,
        y,
        cells: decodeRle(runs, CHUNK_CELLS),
        saved: [x, y, runs],
      });
    this.revision++;
  }
}
