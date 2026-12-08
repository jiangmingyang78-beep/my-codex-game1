export const CHUNK_SIZE = 16;
export const CHUNK_CELLS = CHUNK_SIZE * CHUNK_SIZE;
const mask = CHUNK_SIZE - 1;
const stride = 0x4000000;

export const tileCoordinate = (position: number, tileSize: number) =>
  Math.floor(position / tileSize);
export const chunkCoordinate = (tile: number) => Math.floor(tile / CHUNK_SIZE);
export const chunkCell = (x: number, y: number) =>
  (y & mask) * CHUNK_SIZE + (x & mask);
export function chunkKey(x: number, y: number): number | string {
  return Math.abs(x) < stride / 2 && Math.abs(y) < stride / 2
    ? y * stride + x
    : `${x},${y}`;
}

export interface DirtyChunk<T> {
  readonly x: number;
  readonly y: number;
  readonly value: T;
  quietTicks: number;
}

/** Keeps dormant chunks addressable without visiting them on a simulation tick. */
export class DirtyChunkManager<T> {
  private readonly chunks = new Map<number | string, DirtyChunk<T>>();
  private readonly active = new Set<DirtyChunk<T>>();
  private readonly pending: DirtyChunk<T>[] = [];

  readonly #allocate: () => T;

  constructor(
    private readonly idleTicks: number,
    allocate: () => T,
  ) {
    this.#allocate = allocate;
  }

  get activeCount(): number {
    return this.active.size;
  }

  at(x: number, y: number): DirtyChunk<T> | undefined {
    return this.chunks.get(chunkKey(x, y));
  }

  ensure(x: number, y: number): DirtyChunk<T> {
    const key = chunkKey(x, y);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = { x, y, value: this.#allocate(), quietTicks: 0 };
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  wake(chunk: DirtyChunk<T>): void {
    chunk.quietTicks = 0;
    this.active.add(chunk);
  }

  markCell(x: number, y: number): DirtyChunk<T> {
    const cx = chunkCoordinate(x);
    const cy = chunkCoordinate(y);
    const chunk = this.ensure(cx, cy);
    this.wake(chunk);
    const lx = x & mask;
    const ly = y & mask;
    if (lx === 0) this.wakeIfPresent(cx - 1, cy);
    if (lx === mask) this.wakeIfPresent(cx + 1, cy);
    if (ly === 0) this.wakeIfPresent(cx, cy - 1);
    if (ly === mask) this.wakeIfPresent(cx, cy + 1);
    return chunk;
  }

  wakeIfPresent(x: number, y: number): void {
    const chunk = this.at(x, y);
    if (chunk) this.wake(chunk);
  }

  /** Chunks woken during a step are first visited on the next step. */
  begin(): readonly DirtyChunk<T>[] {
    this.pending.length = 0;
    for (const chunk of this.active) this.pending.push(chunk);
    return this.pending;
  }

  settled(chunk: DirtyChunk<T>, changed: boolean): void {
    if (changed) chunk.quietTicks = 0;
    else if (++chunk.quietTicks >= this.idleTicks) this.active.delete(chunk);
  }

  remove(chunk: DirtyChunk<T>): void {
    this.active.delete(chunk);
    this.chunks.delete(chunkKey(chunk.x, chunk.y));
  }

  schedule(): ChunkSchedule {
    return {
      chunks: Array.from(this.chunks.values(), (c) => [c.x, c.y, c.quietTicks]),
      active: Array.from(this.active, (c) => [c.x, c.y]),
    };
  }
  restoreSchedule(saved: ChunkSchedule) {
    this.active.clear();
    for (const [x, y, quiet] of saved.chunks)
      this.ensure(x, y).quietTicks = quiet;
    for (const [x, y] of saved.active) this.active.add(this.ensure(x, y));
  }

  values(): Iterable<DirtyChunk<T>> {
    return this.chunks.values();
  }
}

export interface ChunkSchedule {
  chunks: [number, number, number][];
  active: [number, number][];
}
