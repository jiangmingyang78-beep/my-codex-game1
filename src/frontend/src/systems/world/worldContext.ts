import { distance2D } from "@/core/spatialHash";
import type { GameEvent } from "@/core/types";
import { CrowdSeparation } from "./crowdSeparation";
import type { ElementGrid, ElementTerrain } from "./elementGrid";
import { FlowField, lightAvoidanceCost } from "./flowField";
import { VisibilityMask } from "./fovShadowcast";
import type { LightGrid } from "./lightGrid";
type Point = { x: number; y: number };
export interface WorldAdapter {
  tuning: { brightCost: number; fireCost: number; hearingTiles: number };
  tileSize: number;
  solid(x: number, y: number): boolean;
  opaque(x: number, y: number): boolean;
  light: LightGrid;
  elements: ElementGrid;
  terrain: ElementTerrain;
}
export interface IWorldContext extends WorldAdapter {
  flow: FlowField;
  prepare(hero: Point, geometry: number): void;
  steer(
    actor: Point,
    dx: number,
    dy: number,
    out: Point,
    shadowFlank?: boolean,
  ): Point;
  clearCrowd(): void;
  addActor(actor: Point): void;
  visible(x: number, y: number): boolean;
  senses(observer: Point, target: Point, awareness?: number): boolean;
  ignite(x: number, y: number, events: GameEvent[]): boolean;
  freeze(x: number, y: number, events: GameEvent[]): void;
}
export { spawnDirector } from "../combat/spawnRules";
/** @public Retained for world-context consumers at the original module path. */
export type { ISpawnDirector } from "../combat/spawnRules";

const SIGHT_RADIUS = 24;
const BUCKETS = 8 * 4;
const WAYS = 4;

export class WorldContext implements IWorldContext {
  readonly flow = new FlowField();
  private shadow?: FlowField;
  private shadowCosts?: Float64Array;
  private readonly costs = new Float64Array(this.flow.size ** 2);
  private readonly solidTiles = new Uint8Array(this.costs.length);
  private readonly burning = new Uint8Array(this.costs.length);
  private readonly masks: VisibilityMask[] = [];
  private readonly valid = new Uint8Array(BUCKETS * WAYS);
  private readonly cursor = new Uint8Array(BUCKETS);
  private cx = Number.NaN;
  private cy = Number.NaN;
  private geometry = -1;
  private lightStamp = -1;
  private checkedLightRevision = -1;
  private checkedLightGrid?: LightGrid;
  private localLightStamp = -1;
  private fireStamp = -1;
  private bright = -1;
  private fire = -1;
  private dirty = true;
  private readonly crowd = new CrowdSeparation();
  private readonly crowdSolid = (x: number, y: number) => this.map.solid(x, y);
  clearCrowd() {
    this.crowd.clear();
  }
  addActor(actor: Point) {
    this.crowd.add(actor, this.cx, this.cy, this.tileSize);
  }
  private next = { x: 0, y: 0 };
  constructor(private readonly map: WorldAdapter) {}
  get tuning() {
    return this.map.tuning;
  }
  get tileSize() {
    return this.map.tileSize;
  }
  get terrain() {
    return this.map.terrain;
  }
  ignite(x: number, y: number, events: GameEvent[]) {
    return this.elements.ignite(x, y, this.terrain, events);
  }
  freeze(x: number, y: number, events: GameEvent[]) {
    this.elements.freeze(x, y, this.terrain, events);
  }
  get elements() {
    return this.map.elements;
  }
  get light() {
    return this.map.light;
  }
  solid(x: number, y: number) {
    return this.map.solid(x, y);
  }
  opaque(x: number, y: number) {
    return this.map.opaque(x, y);
  }
  prepare(hero: Point, geometry: number) {
    const x = Math.floor(hero.x / this.tileSize);
    const y = Math.floor(hero.y / this.tileSize);
    if (x !== this.cx || y !== this.cy || this.geometry !== geometry) {
      if (this.geometry !== geometry) this.valid.fill(0);
      this.cx = x;
      this.cy = y;
      this.geometry = geometry;
      this.dirty = true;
    }
  }
  // Nearby observers can collide in the hash. Compare exact centers and keep
  // four masks per bucket, shared by all observers in this geometry revision.
  private sightAt(x: number, y: number) {
    // Spread an 8 by 4 neighborhood across distinct buckets, even below zero.
    const bucket = (x & 7) | ((y & 3) << 3);
    const start = bucket * WAYS;
    for (let i = start; i < start + WAYS; i++) {
      if (!this.valid[i]) continue;
      const mask = this.masks[i];
      if (mask.centeredAt(x, y)) return mask;
    }
    const slot = start + this.cursor[bucket];
    this.cursor[bucket] = (this.cursor[bucket] + 1) % WAYS;
    this.masks[slot] ??= new VisibilityMask(SIGHT_RADIUS);
    const mask = this.masks[slot];
    mask.compute(x, y, this.map.opaque);
    this.valid[slot] = 1;
    return mask;
  }
  visible(x: number, y: number) {
    if (!Number.isFinite(this.cx)) return false;
    return this.sightAt(this.cx, this.cy).has(x, y);
  }
  senses(observer: Point, target: Point, awareness = 1) {
    const size = this.tileSize;
    const hearing = this.tuning.hearingTiles * size * awareness;
    const dx = observer.x - target.x;
    const dy = observer.y - target.y;
    if (
      Math.abs(dx) <= hearing &&
      Math.abs(dy) <= hearing &&
      distance2D(dx, dy) <= hearing
    )
      return true;
    const x = Math.floor(target.x / size);
    const y = Math.floor(target.y / size);
    const ox = Math.floor(observer.x / size);
    const oy = Math.floor(observer.y / size);
    if (x === this.cx && y === this.cy) return this.visible(ox, oy);
    if (Math.abs(x - ox) > SIGHT_RADIUS || Math.abs(y - oy) > SIGHT_RADIUS)
      return false;
    return this.sightAt(ox, oy).has(x, y);
  }
  private fillCosts(grid: LightGrid) {
    const { size } = this.flow;
    const left = this.cx - (size >> 1);
    const top = this.cy - (size >> 1);
    const { burning, costs, shadowCosts, elements } = this;
    const { brightCost, fireCost } = this.tuning;
    burning.fill(0);
    for (const fire of elements.lights) {
      const x = Math.floor(fire.x / elements.tileSize) - left;
      const y = Math.floor(fire.y / elements.tileSize) - top;
      if (x >= 0 && x < size && y >= 0 && y < size) burning[y * size + x] = 1;
    }
    for (let y = top, i = 0; y < top + size; y++) {
      for (let x = left; x < left + size; x++, i++) {
        if (this.dirty) this.solidTiles[i] = Number(this.map.solid(x, y));
        const solid = this.solidTiles[i];
        const block = solid ? 0 : grid.blockAt(x, y);
        const base = solid
          ? 0
          : 1 + (block >= 10 ? brightCost : 0) + (burning[i] ? fireCost : 0);
        costs[i] = base;
        if (shadowCosts)
          shadowCosts[i] =
            base > 0 && Number.isFinite(base)
              ? base + lightAvoidanceCost(block)
              : base;
      }
    }
  }
  private flowLightRevision(grid: LightGrid, replaced: boolean) {
    if (!this.dirty && !replaced && this.checkedLightRevision === grid.revision)
      return this.localLightStamp;
    this.checkedLightGrid = grid;
    this.checkedLightRevision = grid.revision;
    const size = this.flow.size;
    const half = size >> 1;
    const tile = this.tileSize;
    this.localLightStamp = grid.viewRevision(
      (this.cx - half) * tile,
      (this.cy - half) * tile,
      size * tile,
      size * tile,
    );
    return this.localLightStamp;
  }

  /** Write displacement in pixels. Align before turning to accommodate actor radius. */
  steer(actor: Point, dx: number, dy: number, out: Point, shadowFlank = false) {
    out.x = dx;
    out.y = dy;
    const grid = this.light;
    const gridReplaced = this.checkedLightGrid !== grid;
    const lightStamp = this.flowLightRevision(grid, gridReplaced);
    const refresh =
      this.dirty ||
      gridReplaced ||
      this.lightStamp !== lightStamp ||
      this.fireStamp !== this.elements.lightRevision ||
      this.bright !== this.tuning.brightCost ||
      this.fire !== this.tuning.fireCost;
    const createShadow = shadowFlank && !this.shadow;
    if (createShadow) {
      this.shadow = new FlowField();
      this.shadowCosts = new Float64Array(this.costs.length);
    }
    if (refresh || createShadow) {
      this.fillCosts(grid);
      if (refresh) this.flow.update(this.cx, this.cy, this.costs);
      if (this.shadow && this.shadowCosts)
        this.shadow.update(this.cx, this.cy, this.shadowCosts);
      this.lightStamp = lightStamp;
      this.fireStamp = this.elements.lightRevision;
      this.bright = this.tuning.brightCost;
      this.fire = this.tuning.fireCost;
      this.dirty = false;
    }
    const field = (shadowFlank ? this.shadow : undefined) ?? this.flow;
    const size = this.tileSize;
    const x = Math.floor(actor.x / size);
    const y = Math.floor(actor.y / size);
    if (!field.step(x, y, this.next)) return out;
    const cx = (x + 0.5) * size;
    const cy = (y + 0.5) * size;
    let ax = (this.next.x + 0.5) * size - actor.x;
    let ay = (this.next.y + 0.5) * size - actor.y;
    if (this.next.y === y && Math.abs(cy - actor.y) > size * 0.12) ax = 0;
    if (this.next.x === x && Math.abs(cx - actor.x) > size * 0.12) ay = 0;
    const scale = Math.min(1, distance2D(dx, dy) / (distance2D(ax, ay) || 1));
    out.x = ax * scale;
    out.y = ay * scale;
    this.crowd.separate(
      actor,
      out,
      distance2D(out.x, out.y),
      this.cx,
      this.cy,
      size,
      this.crowdSolid,
    );
    return out;
  }
}
