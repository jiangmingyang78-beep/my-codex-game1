import {
  CHUNK_CELLS,
  CHUNK_SIZE,
  type DirtyChunk,
  DirtyChunkManager,
  chunkCell,
  chunkCoordinate,
} from "./dirtyChunkManager";
import { type PackedChunk, decodeRle, encodeRle } from "./rleSaveCodec";

const attenuation = 38;
const evaporation = 9;
const source = 255;
const meltwater = 196;
const wadingDepth = 92;

export interface FluidTerrain {
  /** A negative height blocks fluid. Equal heights receive weaker runoff. */
  flowHeight?(x: number, y: number): number;
  waterSource?(x: number, y: number): boolean;
}

type Water = {
  current: Uint8Array;
  next: Uint8Array;
  wetCells: number;
  saved?: PackedChunk;
  seeded: boolean;
};
type Chunk = DirtyChunk<Water>;
type Changed = (x: number, y: number, wet: boolean) => void;
const allocate = (): Water => ({
  current: new Uint8Array(CHUNK_CELLS),
  next: new Uint8Array(CHUNK_CELLS),
  wetCells: 0,
  seeded: false,
});
const edges = [
  [0, -1],
  [-1, 0],
  [1, 0],
  [0, 1],
] as const;

/** Attenuated surface water, in fixed steps shared with the element simulation. */
export class LocalCellularAutomata {
  private readonly chunks = new DirtyChunkManager(3, allocate);
  private playerX = Number.NaN;
  private playerY = Number.NaN;

  get activeChunks(): number {
    return this.chunks.activeCount;
  }

  depthAt(x: number, y: number): number {
    return (
      this.chunks.at(chunkCoordinate(x), chunkCoordinate(y))?.value.current[
        chunkCell(x, y)
      ] ?? 0
    );
  }

  isWading(x: number, y: number): boolean {
    return this.depthAt(x, y) >= wadingDepth;
  }

  observe(x: number, y: number, terrain: FluidTerrain): void {
    if (this.playerX === x && this.playerY === y) return;
    if (
      chunkCoordinate(this.playerX) !== chunkCoordinate(x) ||
      chunkCoordinate(this.playerY) !== chunkCoordinate(y)
    ) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++)
          this.chunks.wakeIfPresent(
            chunkCoordinate(x) + dx,
            chunkCoordinate(y) + dy,
          );
      }
    }
    this.playerX = x;
    this.playerY = y;
    if (!terrain.waterSource) return;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (terrain.waterSource(x + dx, y + dy))
          this.add(x + dx, y + dy, source);
      }
    }
  }

  terrainChanged(x: number, y: number): void {
    const cx = chunkCoordinate(x);
    const cy = chunkCoordinate(y);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.chunks.at(cx + dx, cy + dy);
        if (!chunk) continue;
        chunk.value.seeded = true;
        this.chunks.wake(chunk);
      }
    }
  }

  melt(x: number, y: number): void {
    this.add(x, y, meltwater);
  }

  private add(x: number, y: number, amount: number): void {
    if (this.depthAt(x, y) >= amount) return;
    const chunk = this.chunks.markCell(x, y);
    const i = chunkCell(x, y);
    if (!chunk.value.current[i]) chunk.value.wetCells++;
    chunk.value.current[i] = amount;
    chunk.value.saved = undefined;
    chunk.value.seeded = true;
  }

  private wakeBoundary(
    x: number,
    y: number,
    value: number,
    terrain: FluidTerrain,
  ) {
    if (value <= attenuation) return;
    const cx = chunkCoordinate(x);
    const cy = chunkCoordinate(y);
    for (const [dx, dy] of edges) {
      const nx = x + dx;
      const ny = y + dy;
      const tx = chunkCoordinate(nx);
      const ty = chunkCoordinate(ny);
      if ((tx !== cx || ty !== cy) && (terrain.flowHeight?.(nx, ny) ?? -1) >= 0)
        this.chunks.wake(this.chunks.ensure(tx, ty));
    }
  }

  step(terrain: FluidTerrain, changed?: Changed): void {
    const height = terrain.flowHeight;
    if (!height || !this.chunks.activeCount) return;
    for (const { x, y, value } of this.chunks.begin()) {
      if (!value.seeded) continue;
      const left = x * CHUNK_SIZE;
      const top = y * CHUNK_SIZE;
      for (let i = 0; i < CHUNK_SIZE; i++) {
        this.wakeBoundary(left + i, top, value.current[i], terrain);
        this.wakeBoundary(left + i, top + 15, value.current[240 + i], terrain);
        this.wakeBoundary(left, top + i, value.current[i * 16], terrain);
        this.wakeBoundary(
          left + 15,
          top + i,
          value.current[i * 16 + 15],
          terrain,
        );
      }
      value.seeded = false;
    }
    const active = this.chunks.begin();
    for (const chunk of active) this.evolve(chunk, height);
    for (const chunk of active) {
      const { current, next } = chunk.value;
      const left = chunk.x * CHUNK_SIZE;
      const top = chunk.y * CHUNK_SIZE;
      let dirty = false;
      let wet = 0;
      for (let i = 0; i < CHUNK_CELLS; i++) {
        const value = next[i];
        if (value) wet++;
        if (value === current[i]) continue;
        const x = left + (i % CHUNK_SIZE);
        const y = top + (i >> 4);
        dirty = true;
        const wetBefore = current[i] >= wadingDepth;
        const wetAfter = value >= wadingDepth;
        if (wetBefore !== wetAfter) changed?.(x, y, wetAfter);
        if ((i & 15) === 0 || (i & 15) === 15 || i < 16 || i >= 240)
          this.wakeBoundary(x, y, value, terrain);
      }
      chunk.value.wetCells = wet;
      if (dirty) chunk.value.saved = undefined;
      chunk.value.current = next;
      chunk.value.next = current;
      this.chunks.settled(chunk, dirty);
      if (!wet && chunk.quietTicks >= 3) this.chunks.remove(chunk);
    }
  }

  private evolve(
    chunk: Chunk,
    height: NonNullable<FluidTerrain["flowHeight"]>,
  ): void {
    const { current, next } = chunk.value;
    const left = chunk.x * CHUNK_SIZE;
    const top = chunk.y * CHUNK_SIZE;
    const north = this.chunks.at(chunk.x, chunk.y - 1)?.value.current;
    const south = this.chunks.at(chunk.x, chunk.y + 1)?.value.current;
    const west = this.chunks.at(chunk.x - 1, chunk.y)?.value.current;
    const east = this.chunks.at(chunk.x + 1, chunk.y)?.value.current;
    for (let i = 0; i < CHUNK_CELLS; i++) {
      const currentDepth = current[i];
      if (currentDepth === source) {
        next[i] = source;
        continue;
      }
      const col = i & 15;
      const above = i >= 16 ? current[i - 16] : (north?.[i + 240] ?? 0);
      const below = i < 240 ? current[i + 16] : (south?.[i - 240] ?? 0);
      const before = col ? current[i - 1] : (west?.[i + 15] ?? 0);
      const after = col < 15 ? current[i + 1] : (east?.[i - 15] ?? 0);
      const remaining = Math.max(0, currentDepth - evaporation);
      if (Math.max(above, below, before, after) <= attenuation + remaining) {
        next[i] = remaining;
        continue;
      }
      const x = left + col;
      const y = top + (i >> 4);
      const level = height(x, y);
      if (level < 0) {
        next[i] = 0;
        continue;
      }
      next[i] = Math.max(
        remaining,
        above > attenuation && height(x, y - 1) >= level
          ? above - attenuation
          : 0,
        below > attenuation && height(x, y + 1) >= level
          ? below - attenuation
          : 0,
        before > attenuation && height(x - 1, y) >= level
          ? before - attenuation
          : 0,
        after > attenuation && height(x + 1, y) >= level
          ? after - attenuation
          : 0,
      );
    }
  }

  replay(visit: Changed): void {
    for (const { x, y, value } of this.chunks.values()) {
      for (let i = 0; i < CHUNK_CELLS; i++) {
        if (value.current[i] >= wadingDepth)
          visit(x * CHUNK_SIZE + (i & 15), y * CHUNK_SIZE + (i >> 4), true);
      }
    }
  }

  checkpoint() {
    return {
      x: this.playerX,
      y: this.playerY,
      water: this.save(),
      schedule: this.chunks.schedule(),
      seeded: Array.from(this.chunks.values())
        .filter((c) => c.value.seeded)
        .map((c) => [c.x, c.y]),
    };
  }
  resume(save: ReturnType<LocalCellularAutomata["checkpoint"]>) {
    this.playerX = save.x;
    this.playerY = save.y;
    this.chunks.restoreSchedule(save.schedule);
    this.restore(save.water);
    this.chunks.restoreSchedule(save.schedule);
    for (const c of this.chunks.values()) c.value.seeded = false;
    for (const [x, y] of save.seeded)
      this.chunks.ensure(x, y).value.seeded = true;
  }

  save(): PackedChunk[] {
    const output: PackedChunk[] = [];
    for (const { x, y, value } of this.chunks.values()) {
      if (value.wetCells) {
        value.saved ??= [x, y, encodeRle(value.current)];
        output.push(value.saved);
      }
    }
    return output;
  }

  restore(chunks: readonly PackedChunk[]): void {
    for (const [x, y, runs] of chunks) {
      const chunk = this.chunks.ensure(x, y);
      chunk.value.current = decodeRle(runs, CHUNK_CELLS);
      chunk.value.saved = [x, y, runs];
      chunk.value.wetCells = chunk.value.current.reduce(
        (n, v) => n + Number(v > 0),
        0,
      );
      if (chunk.value.wetCells) {
        chunk.value.seeded = true;
        this.chunks.wake(chunk);
      }
    }
  }
}
