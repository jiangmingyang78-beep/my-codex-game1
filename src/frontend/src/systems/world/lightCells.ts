import { ChunkLightLevels } from "@/core/chunkLightLevels";
import { chunkKey } from "@/core/dirtyChunkManager";
import { type LightRevisions, visitLitTiles } from "./lightRevisions";

type Key = number | string;
const MAX_FREE_CELLS = 2048;

interface LightCell {
  tx: number;
  ty: number;
  contributions: Map<string, number>;
  level: number;
  stamp: number;
}

/** Owns sparse source contributions and the packed levels used by readers. */
export class LightCells {
  private readonly cells = new Map<Key, LightCell>();
  private readonly free: LightCell[] = [];
  private readonly levels = new ChunkLightLevels();
  private readonly physical?: ChunkLightLevels;

  constructor(
    private readonly versions: LightRevisions,
    private readonly presentationLightId?: string,
  ) {
    if (presentationLightId) this.physical = new ChunkLightLevels();
  }

  get(x: number, y: number, physical = false): number {
    return (physical && this.physical ? this.physical : this.levels).get(x, y);
  }

  visit(
    size: number,
    view: { x: number; y: number; width: number; height: number },
    visit: (x: number, y: number, level: number) => void,
  ) {
    visitLitTiles(size, this.cells, this.levels, view, visit);
  }

  clear() {
    this.levels.clear();
    this.physical?.clear();
    for (const cell of this.cells.values()) this.recycle(cell);
    this.cells.clear();
  }

  private recycle(cell: LightCell) {
    if (this.free.length >= MAX_FREE_CELLS) return;
    cell.contributions.clear();
    this.free.push(cell);
  }

  private write(cell: LightCell, previous: number, source: string) {
    if (
      cell.level !== previous &&
      this.levels.set(cell.tx, cell.ty, cell.level)
    )
      this.versions.mark(cell.tx, cell.ty);
    if (this.physical && source !== this.presentationLightId) {
      let level = 0;
      for (const [id, value] of cell.contributions) {
        if (id !== this.presentationLightId) level = Math.max(level, value);
      }
      this.physical.set(cell.tx, cell.ty, level);
    }
  }

  remove(id: string, keys: readonly Key[], retained: number) {
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const cell = this.cells.get(key);
      if (!cell || (retained && cell.stamp === retained)) continue;
      const previous = cell.level;
      const removed = cell.contributions.get(id);
      if (removed === undefined) continue;
      cell.contributions.delete(id);
      if (removed === previous || Number.isNaN(previous)) {
        cell.level = 0;
        for (const level of cell.contributions.values())
          cell.level = Math.max(cell.level, level);
      }
      this.write(cell, previous, id);
      if (!cell.contributions.size) {
        this.cells.delete(key);
        this.recycle(cell);
      }
    }
  }

  set(id: string, tx: number, ty: number, level: number, stamp: number): Key {
    const key = chunkKey(tx, ty);
    let cell = this.cells.get(key);
    if (!cell) {
      cell = this.free.pop() ?? {
        tx,
        ty,
        contributions: new Map(),
        level: 0,
        stamp: 0,
      };
      cell.tx = tx;
      cell.ty = ty;
      cell.level = 0;
      this.cells.set(key, cell);
    }
    const previous = cell.level;
    const before = cell.contributions.get(id);
    cell.stamp = stamp;
    if (before !== level) {
      cell.contributions.set(id, level);
      if (before === previous && level < previous) {
        cell.level = level;
        for (const other of cell.contributions.values())
          cell.level = Math.max(cell.level, other);
      } else cell.level = Math.max(previous, level);
      this.write(cell, previous, id);
    }
    return key;
  }
}
