import { VisibilityMask } from "./fovShadowcast";

const tileKey = (x: number, y: number) => y * 0x100000 + x;
const MAX_FREE_CELLS = 2048;

export interface LightSource {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface LightRule {
  maxSky: number;
  maxBlock: number;
}

interface TrackedLight extends LightSource {
  next?: LightSource;
  readonly litKeys: number[];
  stamped: boolean;
  seenInSync: number;
}

interface LightCell {
  tx: number;
  ty: number;
  contributions: Map<string, number>;
  level: number;
}

interface ViewStamp {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  gridRevision: number;
  visibleRevision: number;
}

/** Sparse tile grid. Sky is uniform outdoors, so changing weather costs one write. */
export class LightGrid {
  private sky = 15;
  private readonly sources = new Map<string, TrackedLight>();
  private readonly cells = new Map<number, LightCell>();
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
  revision = 0;
  private readonly chunkVersions = new Map<number, number>();
  private resetRevision = 0;
  // The tint and the torch halo ask for slightly different rectangles of the same grid.
  private readonly viewStamps: ViewStamp[] = [];
  private nextViewStamp = 0;
  private sourceSync = 0;

  viewRevision(x: number, y: number, width: number, height: number) {
    if (
      !Number.isFinite(x + width) ||
      !Number.isFinite(y + height) ||
      width <= 0 ||
      height <= 0
    )
      return this.resetRevision;
    const span = this.tileSize * 16;
    const fromX = Math.floor(x / span);
    const fromY = Math.floor(y / span);
    const toX = Math.ceil((x + width) / span);
    const toY = Math.ceil((y + height) / span);
    for (let i = 0; i < this.viewStamps.length; i++) {
      const stamp = this.viewStamps[i];
      if (
        stamp.gridRevision === this.revision &&
        stamp.fromX === fromX &&
        stamp.fromY === fromY &&
        stamp.toX === toX &&
        stamp.toY === toY
      ) {
        this.nextViewStamp = 1 - i;
        return stamp.visibleRevision;
      }
    }
    let visibleRevision = this.resetRevision;
    for (let cy = fromY; cy < toY; cy++)
      for (let cx = fromX; cx < toX; cx++)
        visibleRevision = Math.max(
          visibleRevision,
          this.chunkVersions.get(tileKey(cx, cy)) ?? 0,
        );
    const i = this.nextViewStamp;
    this.nextViewStamp = 1 - i;
    const stamp = this.viewStamps[i];
    if (stamp) {
      stamp.fromX = fromX;
      stamp.fromY = fromY;
      stamp.toX = toX;
      stamp.toY = toY;
      stamp.gridRevision = this.revision;
      stamp.visibleRevision = visibleRevision;
    } else {
      this.viewStamps[i] = {
        fromX,
        fromY,
        toX,
        toY,
        gridRevision: this.revision,
        visibleRevision,
      };
    }
    return visibleRevision;
  }
  private geometry = -1;
  private masks = new Map<string, VisibilityMask>();
  constructor(
    readonly tileSize: number,
    private readonly opaque?: (x: number, y: number) => boolean,
  ) {}
  invalidate(revision: number) {
    if (revision === this.geometry) return;
    this.geometry = revision;
    this.chunkVersions.clear();
    this.resetRevision = ++this.revision;
    for (const cell of this.cells.values()) this.recycleCell(cell);
    this.cells.clear();
    this.masks.clear();
    for (const source of this.sources.values()) this.addLight(source);
    for (const source of this.elementalSources.values()) this.addLight(source);
    this.revision++;
  }
  sourceVisible(id: string, x: number, y: number) {
    return this.masks.get(id)?.has(x, y) ?? !this.opaque;
  }
  blockAt(x: number, y: number) {
    return this.cells.get(tileKey(x, y))?.level ?? 0;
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
      if (!this.validLight(source, requirePositiveRadius)) continue;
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
      } else if (slot.next || !this.same(slot, source)) {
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
          if (this.same(slot, next)) continue;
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

  private validLight(source: LightSource, requirePositiveRadius: boolean) {
    return (
      (!requirePositiveRadius || source.radius > 0) &&
      Number.isFinite(source.radius) &&
      Number.isFinite(source.x) &&
      Number.isFinite(source.y)
    );
  }

  private same(a: LightSource, b: LightSource) {
    return a.x === b.x && a.y === b.y && a.radius === b.radius;
  }

  private recycleCell(cell: LightCell) {
    if (this.freeCells.length >= MAX_FREE_CELLS) return;
    cell.contributions.clear();
    this.freeCells.push(cell);
  }

  private beginStamp() {
    this.revision++;
    if (this.chunkVersions.size > 4096) {
      this.chunkVersions.clear();
      this.resetRevision = this.revision;
    }
  }

  private markTileChanged(cell: LightCell) {
    this.chunkVersions.set(
      tileKey(Math.floor(cell.tx / 16), Math.floor(cell.ty / 16)),
      this.revision,
    );
  }

  private removeLight(source: TrackedLight) {
    this.beginStamp();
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
      if (previous !== cell.level) this.markTileChanged(cell);
      if (!cell.contributions.size) {
        this.cells.delete(key);
        this.recycleCell(cell);
      }
    }
    source.litKeys.length = 0;
  }

  private addLight(s: TrackedLight) {
    this.beginStamp();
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
        const distance = Math.hypot(
          (tx + 0.5) * size - s.x,
          (ty + 0.5) * size - s.y,
        );
        if (distance >= reach) continue;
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
          distance <= s.radius
            ? 3 + Math.round(12 * (1 - distance / s.radius))
            : Math.ceil((2 * (reach - distance)) / size);
        cell.contributions.set(s.id, level);
        s.litKeys.push(key);
        cell.level = Math.max(previous, level);
        if (previous !== cell.level) this.markTileChanged(cell);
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

  getLightLevel(x: number, y: number) {
    const block = this.blockAtPixel(x, y);
    return { sky: this.sky, block, effective: Math.max(this.sky, block) };
  }

  forEachLitTile(
    view: { x: number; y: number; width: number; height: number },
    visit: (x: number, y: number, level: number) => void,
  ) {
    const size = this.tileSize;
    if (!(view.width > 0 && view.height > 0)) return;
    const left = Math.floor(view.x / size);
    const top = Math.floor(view.y / size);
    const right = Math.ceil((view.x + view.width) / size);
    const bottom = Math.ceil((view.y + view.height) / size);
    if ((view.width * view.height) / (size * size) > this.cells.size) {
      for (const cell of this.cells.values()) {
        const { tx, ty } = cell;
        if (tx >= left && tx < right && ty >= top && ty < bottom)
          visit(tx * size, ty * size, cell.level);
      }
      return;
    }
    for (let ty = top; ty < bottom; ty++) {
      for (let tx = left; tx < right; tx++) {
        const level = this.blockAt(tx, ty);
        if (level) visit(tx * size, ty * size, level);
      }
    }
  }

  isSafeFromSpawn(x: number, y: number, rule: LightRule) {
    const size = this.tileSize;
    return (
      this.sky > rule.maxSky ||
      this.blockAt(Math.floor(x / size), Math.floor(y / size)) > rule.maxBlock
    );
  }
}
