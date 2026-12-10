import { distance2D } from "@/core/spatialHash";
import type { GameEvent } from "@/core/types";
import { CrowdSeparation } from "./crowdSeparation";
import type { ElementGrid, ElementTerrain } from "./elementGrid";
import { FlowField, withLightAvoidance } from "./flowField";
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

export class WorldContext implements IWorldContext {
  readonly flow = new FlowField();
  private shadow?: {
    flow: FlowField;
    cost: ReturnType<typeof withLightAvoidance>;
  };
  private sight = new VisibilityMask(24);
  private readonly observerMasks = new Array<VisibilityMask | null>(64).fill(
    null,
  );
  private readonly observerX = new Int32Array(64);
  private readonly observerY = new Int32Array(64);
  private readonly observerReady = new Uint8Array(64);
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
      if (this.geometry !== geometry) this.observerReady.fill(0);
      this.cx = x;
      this.cy = y;
      this.geometry = geometry;
      this.sight.compute(x, y, this.map.opaque);
      this.dirty = true;
    }
  }
  visible(x: number, y: number) {
    return this.sight.has(x, y);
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
    if (
      Math.abs(x - ox) > this.sight.radius ||
      Math.abs(y - oy) > this.sight.radius
    )
      return false;
    const slot = (Math.imul(ox, 0x9e3779b1) ^ Math.imul(oy, 0x85ebca6b)) & 63;
    this.observerMasks[slot] ??= new VisibilityMask(this.sight.radius);
    const mask = this.observerMasks[slot];
    if (
      !this.observerReady[slot] ||
      this.observerX[slot] !== ox ||
      this.observerY[slot] !== oy
    ) {
      this.observerReady[slot] = 1;
      this.observerX[slot] = ox;
      this.observerY[slot] = oy;
      mask.compute(ox, oy, this.map.opaque);
    }
    return mask.has(x, y);
  }
  private readonly cost = (x: number, y: number) =>
    this.map.solid(x, y)
      ? 0
      : 1 +
        (this.light.blockAt(x, y) >= 10 ? this.tuning.brightCost : 0) +
        (this.elements.size && this.elements.at(x, y)?.burning
          ? this.tuning.fireCost
          : 0);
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
    if (
      this.dirty ||
      gridReplaced ||
      this.lightStamp !== lightStamp ||
      this.fireStamp !== this.elements.lightRevision ||
      this.bright !== this.tuning.brightCost ||
      this.fire !== this.tuning.fireCost
    ) {
      this.flow.update(this.cx, this.cy, this.cost);
      if (this.shadow)
        this.shadow.flow.update(this.cx, this.cy, this.shadow.cost);
      this.lightStamp = lightStamp;
      this.fireStamp = this.elements.lightRevision;
      this.bright = this.tuning.brightCost;
      this.fire = this.tuning.fireCost;
      this.dirty = false;
    }
    if (shadowFlank && !this.shadow) {
      const flow = new FlowField();
      const cost = withLightAvoidance(this.cost, {
        blockAt: (x, y) => this.light.blockAt(x, y),
      });
      flow.compute(this.cx, this.cy, cost);
      this.shadow = { flow, cost };
    }
    const field = (shadowFlank ? this.shadow?.flow : undefined) ?? this.flow;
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
