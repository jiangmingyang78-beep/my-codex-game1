import { ChunkLightLevels } from "@/core/chunkLightLevels";
import { chunkKey } from "@/core/dirtyChunkManager";
import { VisibilityMask } from "./fovShadowcast";
import { LightRevisions } from "./lightRevisions";
import { type LightSource, sameLight, validLight } from "./lightSourceGeometry";
import { visitLitTiles } from "./lightViewport";

const tileKey = chunkKey;
const MAX_FREE_CELLS = 2048;

export type { LightSource } from "./lightSourceGeometry";

export interface LightRule {
  maxSky: number;
  maxBlock: number;
}

interface TrackedLight extends LightSource {
  next?: LightSource;
  readonly litKeys: (number | string)[];
  stamped: boolean;
  seenInSync: number;
}

interface LightCell {
  tx: number;
  ty: number;
  contributions: Map<string, number>;
  level: number;
}

/** Sparse tile grid. Sky is uniform outdoors, so changing weather costs one write. */
export class LightGrid {
  private sky = 15;
  private readonly sources = new Map<string, TrackedLight>();
  private readonly cells = new Map<number | string, LightCell>();
  private readonly freeCells: LightCell[] = [];

  private readonly elementalSources = new Map<string, TrackedLight>();
  private elementOwner?: object;
  private elementRevision = -1;

  /** Element lights change only at ignition and extinction. Normal light sync leaves these stamps intact. */
  syncElements(grid: {
    lightRevision: number;
    readonly lights: Iterable<LightSource>;
  }) {
    if (
      grid === this.elementOwner &&
      grid.lightRevision === this.elementRevision
    )
      return;
    this.syncSources(this.elementalSources, grid.lights);
    this.elementOwner = grid;
    this.elementRevision = grid.lightRevision;
  }
  private readonly versions = new LightRevisions();
  private readonly lightGrid = new ChunkLightLevels();
  private readonly physicalGrid?: ChunkLightLevels;
  private sourceSync = 0;

  get revision(): number {
    return this.versions.revision;
  }

  viewRevision(x: number, y: number, width: number, height: number) {
    return this.versions.visible(this.tileSize, x, y, width, height);
  }

  private geometry = -1;
  private masks = new Map<string, VisibilityMask>();
  constructor(
    readonly tileSize: number,
    private readonly opaque?: (x: number, y: number) => boolean,
    private readonly presentationLightId?: string,
  ) {
    if (presentationLightId) this.physicalGrid = new ChunkLightLevels();
  }
  invalidate(revision: number) {
    if (revision === this.geometry) return;
    this.geometry = revision;
    this.versions.reset();
    this.lightGrid.clear();
    this.physicalGrid?.clear();
    for (const cell of this.cells.values()) this.recycleCell(cell);
    this.cells.clear();
    this.masks.clear();
    for (const source of this.sources.values()) this.addLight(source);
    for (const source of this.elementalSources.values()) this.addLight(source);
    this.versions.begin();
  }
  sourceVisible(id: string, x: number, y: number) {
    return this.masks.get(id)?.has(x, y) ?? !this.opaque;
  }
  blockAt(x: number, y: number) {
    return this.lightGrid.get(x, y);
  }

  sync(sky: number, sources: readonly LightSource[]) {
    this.sky = Math.max(0, Math.min(15, Math.round(sky)));
    this.syncSources(this.sources, sources, true);
  }

  private syncSources(
    active: Map<string, TrackedLight>,
    incoming: Iterable<LightSource>,
    requirePositiveRadius = false,
  ) {
    // Count unique eligible IDs. Repeated IDs commit their last eligible value.
    const pass = ++this.sourceSync;
    let seen = 0;
    let changed = false;
    for (const source of incoming) {
      if (!validLight(source, requirePositiveRadius)) continue;
      let slot = active.get(source.id);
      if (!slot) {
        slot = {
          id: source.id,
          x: source.x,
          y: source.y,
          radius: source.radius,
          litKeys: [],
          stamped: false,
          seenInSync: 0,
        };
        active.set(source.id, slot);
        slot.next = source;
      } else if (slot.next || !sameLight(slot, source)) {
        slot.next = source;
      }
      if (slot.next) changed = true;
      if (slot.seenInSync !== pass) seen++;
      slot.seenInSync = pass;
    }
    if (!changed && seen === active.size) return;
    for (const slot of active.values()) {
      if (slot.seenInSync !== pass) {
        this.removeLight(slot);
        this.masks.delete(slot.id);
        active.delete(slot.id);
      } else if (slot.next) {
        const next = slot.next;
        slot.next = undefined;
        if (slot.stamped) {
          if (sameLight(slot, next)) continue;
          this.removeLight(slot);
        }
        slot.x = next.x;
        slot.y = next.y;
        slot.radius = next.radius;
        this.addLight(slot);
        slot.stamped = true;
      }
    }
  }

  private recycleCell(cell: LightCell) {
    if (this.freeCells.length >= MAX_FREE_CELLS) return;
    cell.contributions.clear();
    this.freeCells.push(cell);
  }

  private writeTile(cell: LightCell): void {
    if (this.lightGrid.set(cell.tx, cell.ty, cell.level))
      this.versions.mark(cell.tx, cell.ty);
    if (this.physicalGrid) {
      let level = 0;
      for (const [id, contribution] of cell.contributions) {
        if (id !== this.presentationLightId)
          level = Math.max(level, contribution);
      }
      this.physicalGrid.set(cell.tx, cell.ty, level);
    }
  }

  private removeLight(source: TrackedLight) {
    this.versions.begin();
    for (const key of source.litKeys) {
      const cell = this.cells.get(key);
      if (!cell) continue;
      const removed = cell.contributions.get(source.id);
      if (removed === undefined) continue;
      cell.contributions.delete(source.id);
      const previous = cell.level;
      if (removed === previous || Number.isNaN(previous)) {
        cell.level = 0;
        for (const level of cell.contributions.values())
          cell.level = Math.max(cell.level, level);
      }
      this.writeTile(cell);
      if (!cell.contributions.size) {
        this.cells.delete(key);
        this.recycleCell(cell);
      }
    }
    source.litKeys.length = 0;
  }

  private addLight(s: TrackedLight) {
    this.versions.begin();
    // Geometry invalidation rebuilds the footprint with the same array.
    s.litKeys.length = 0;
    const size = this.tileSize;
    const reach = s.radius + size;
    let mask = this.masks.get(s.id);
    if (this.opaque) {
      const radius = Math.ceil(reach / size) + 1;
      if (!mask || mask.radius !== radius) mask = new VisibilityMask(radius);
      mask.compute(Math.floor(s.x / size), Math.floor(s.y / size), this.opaque);
      this.masks.set(s.id, mask);
    }
    for (
      let ty = Math.floor((s.y - reach) / size);
      ty <= Math.floor((s.y + reach) / size);
      ty++
    ) {
      for (
        let tx = Math.floor((s.x - reach) / size);
        tx <= Math.floor((s.x + reach) / size);
        tx++
      ) {
        if (mask && !mask.has(tx, ty)) continue;
        const dx = Math.abs((tx + 0.5) * size - s.x);
        const dy = Math.abs((ty + 0.5) * size - s.y);
        if (dx * dx + dy * dy >= reach * reach) continue;
        const distance = Math.max(dx, dy);
        const key = tileKey(tx, ty);
        let cell = this.cells.get(key);
        if (!cell) {
          cell = this.freeCells.pop() ?? {
            tx,
            ty,
            contributions: new Map(),
            level: 0,
          };
          cell.tx = tx;
          cell.ty = ty;
          cell.level = 0;
          this.cells.set(key, cell);
        }
        const previous = cell.level;
        // The last visible tile is safe even for ordinary night enemies (threshold 2).
        const level =
          s.radius > 0 && distance <= s.radius
            ? 3 + Math.round(12 * (1 - distance / s.radius))
            : Math.ceil((2 * (reach - distance)) / size);
        cell.contributions.set(s.id, level);
        s.litKeys.push(key);
        cell.level = Math.max(previous, level);
        this.writeTile(cell);
      }
    }
  }

  /** Block light only, without building a full sky/block/effective sample. */
  blockAtPixel(x: number, y: number) {
    return this.blockAt(
      Math.floor(x / this.tileSize),
      Math.floor(y / this.tileSize),
    );
  }

  getLightLevel(x: number, y: number, physical = false) {
    const levels =
      physical && this.physicalGrid ? this.physicalGrid : this.lightGrid;
    const block = levels.get(
      Math.floor(x / this.tileSize),
      Math.floor(y / this.tileSize),
    );
    return { sky: this.sky, block, effective: Math.max(this.sky, block) };
  }

  forEachLitTile(
    view: { x: number; y: number; width: number; height: number },
    visit: (x: number, y: number, level: number) => void,
  ) {
    visitLitTiles(this.tileSize, this.cells, this.lightGrid, view, visit);
  }

  isSafeFromSpawn(x: number, y: number, rule: LightRule) {
    const size = this.tileSize;
    return (
      this.sky > rule.maxSky ||
      this.blockAt(Math.floor(x / size), Math.floor(y / size)) > rule.maxBlock
    );
  }
}
