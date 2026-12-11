import { chemistryTileCue } from "./chemistryCue";
import {
  type ChemistryExposure,
  chemistryTimers,
  hasChemistryPhase,
  reactToHeat,
} from "./chemistryReactions";
import {
  type DirtyChunk,
  DirtyChunkManager,
  chunkCoordinate,
  chunkKey,
} from "./dirtyChunkManager";
import { chemistryRules as rules } from "./elementAttributes";
import type { GameEvent } from "./types";

export interface ChemistryCell {
  steam: number;
  ice: number;
  crystal: number;
  crystalRest: number;
  water: number;
  ember: number;
}

const key = (x: number, y: number) =>
  Number.isInteger(x) && Number.isInteger(y) ? chunkKey(x, y) : `${x},${y}`;

type Position = { x: number; y: number };
type Tile = ChemistryCell & Position;
type Bucket = DirtyChunk<Map<number | string, Tile>>;
export class ElementChemistry {
  enabled = true;
  time = 0;
  visited = 0;
  iceUntil = 0;
  private elapsed = 0;
  private cursor = 0;
  private readonly chunks = new DirtyChunkManager(
    1,
    () => new Map<number | string, Tile>(),
  );
  private readonly pendingHeat = new Map<number | string, Position>();
  private readonly crystals = new Set<Tile>();
  private readonly active = new Map<
    number | string,
    { tile: Tile; chunk: Bucket }
  >();
  constructor(private readonly tileSize: number) {}
  get(x: number, y: number): ChemistryCell | undefined {
    const tile = this.active.get(key(x, y))?.tile;
    if (tile && hasChemistryPhase(tile, this.time)) return tile;
  }
  private is(x: number, y: number, kind: keyof ChemistryCell) {
    return (this.active.get(key(x, y))?.tile[kind] ?? 0) > this.time;
  }
  polarity(x: number, y: number): "white" | "black" | undefined {
    const tile = this.get(x, y);
    if (!tile) return;
    if (tile.steam > this.time) return "white";
    if (tile.ice > this.time || tile.ember > this.time) return "black";
  }
  requestHeat(x: number, y: number): void {
    if (this.enabled && this.pendingHeat.size < rules.adventure.maxCellsPerTick)
      this.pendingHeat.set(key(x, y), { x, y });
  }
  private tile(x: number, y: number): Tile {
    const id = key(x, y);
    const existing = this.active.get(id);
    if (existing) return existing.tile;
    const chunk = this.chunks.markCell(x, y);
    const tile = {
      x,
      y,
      steam: 0,
      ice: 0,
      crystal: 0,
      water: 0,
      ember: 0,
      crystalRest: 0,
    };
    chunk.value.set(id, tile);
    this.active.set(id, { tile, chunk });
    return tile;
  }
  extinguished(x: number, y: number): void {
    if (this.enabled) this.tile(x, y).ember = this.time + rules.emberSec;
  }
  ready(dt: number): boolean {
    if (!this.enabled || !Number.isFinite(dt) || dt <= 0) return false;
    this.time += dt;
    this.elapsed += dt;
    if (this.elapsed < rules.stepSec) return false;
    this.elapsed %= rules.stepSec;
    return true;
  }
  advance(context: ChemistryExposure, events: GameEvent[]): void {
    const mode = rules[context.mode];
    const radius = mode.activityRadiusTiles;
    const isHot = (x: number, y: number) => {
      for (const source of context.heat)
        if (
          Math.max(Math.abs(x - source.x), Math.abs(y - source.y)) <=
          mode.heatRadiusTiles
        )
          return true;
      return false;
    };
    this.visited = 1;
    this.react(
      context.x,
      context.y,
      isHot(context.x, context.y),
      context,
      events,
    );
    const nearby = (x: number, y: number) =>
      Math.max(Math.abs(x - context.x), Math.abs(y - context.y)) <= radius;
    const cleanup = Math.min(this.active.size, mode.maxCellsPerTick >> 2);
    let cleaned = 0;
    for (const id of this.active.keys()) {
      if (cleaned++ === cleanup) break;
      const entry = this.active.get(id)!;
      const { tile, chunk } = entry;
      const t = this.time;
      this.active.delete(id);
      if (tile.crystal <= t) this.crystals.delete(tile);
      if (hasChemistryPhase(tile, t)) this.active.set(id, entry);
      else {
        chunk.value.delete(id);
        if (!chunk.value.size) this.chunks.remove(chunk);
      }
      this.visited++;
    }
    const hot = mode.maxCellsPerTick >> 2;
    let consumed = 0;
    for (const [id, cell] of this.pendingHeat) {
      this.pendingHeat.delete(id);
      if (nearby(cell.x, cell.y))
        this.react(cell.x, cell.y, true, context, events);
      this.visited++;
      if (++consumed >= hot) break;
    }
    // The rotating local window discovers base water and visits nearby dirty chunks.
    const width = 2 * radius + 1;
    const scans = Math.min(width * width, mode.maxCellsPerTick - this.visited);
    for (let i = 0; i < scans; i++) {
      const index = this.cursor++ % (width * width);
      const x = context.x + (index % width) - radius;
      const y = context.y + Math.floor(index / width) - radius;
      if (x !== context.x || y !== context.y)
        this.react(x, y, isHot(x, y), context, events);
      this.visited++;
    }
    this.cursor %= width * width;
  }
  private react(
    x: number,
    y: number,
    heat: boolean,
    input: ChemistryExposure,
    events: GameEvent[],
  ) {
    if (
      (!heat &&
        input.stage !== rules.frostStage &&
        !input.base(x, y)?.burning) ||
      input.protected(x, y) ||
      (input.terrain.flowHeight?.(x, y) ?? 0) < 0
    )
      return;
    reactToHeat(x, y, heat, input, this.time, {
      has: (tx, ty, field) => this.is(tx, ty, field),
      tile: (tx, ty) => this.tile(tx, ty),
      emit: (kind, tile) =>
        chemistryTileCue(events, kind, tile, this.tileSize, input.stage),
      crystal: (tile) => this.crystals.add(tile),
      canForm: this.crystals.size < rules[input.mode].maxCrystals,
      freezeUntil: (time) => {
        this.iceUntil = Math.max(this.iceUntil, time);
      },
    });
  }
  visitPhases(
    left: number,
    top: number,
    right: number,
    bottom: number,
    visit: (tile: Tile) => void,
  ) {
    if (this.active.size === 0) return;
    for (let cy = chunkCoordinate(top); cy <= chunkCoordinate(bottom); cy++)
      for (let cx = chunkCoordinate(left); cx <= chunkCoordinate(right); cx++)
        for (const tile of this.chunks.at(cx, cy)?.value.values() ?? [])
          if (
            tile.x >= left &&
            tile.x <= right &&
            tile.y >= top &&
            tile.y <= bottom
          )
            visit(tile);
  }
  visitCrystals(
    x: number,
    y: number,
    reach: number,
    visit: (tile: Position) => void,
  ) {
    if (this.crystals.size === 0) return;
    this.visitPhases(x - reach, y - reach, x + reach, y + reach, (tile) => {
      if (
        tile.crystal > this.time &&
        Math.hypot(tile.x - x, tile.y - y) <= reach
      )
        visit(tile);
    });
  }
  isMeltwater(x: number, y: number): boolean {
    return this.is(x, y, "water") && !this.is(x, y, "ice");
  }

  collectMeltwater(x: number, y: number): boolean {
    if (!this.isMeltwater(x, y)) return false;
    this.tile(x, y).water = 0;
    return true;
  }

  breakCrystal(
    x: number,
    y: number,
    events: GameEvent[],
    stage: number,
    toward?: Position,
  ): boolean {
    if (!this.is(x, y, "crystal")) return false;
    const tile = this.tile(x, y);
    tile.crystal = 0;
    tile.crystalRest = this.time + rules.crystalRestSec;
    this.crystals.delete(tile);
    chemistryTileCue(
      events,
      "crystal_break",
      tile,
      this.tileSize,
      stage,
      toward,
    );
    return true;
  }
  *rows() {
    for (const { tile } of this.active.values()) {
      const values = chemistryTimers.map((field) =>
        Math.max(0, tile[field] - this.time),
      );
      if (values.some(Boolean)) yield [tile.x, tile.y, ...values];
    }
  }
  load(rows: Iterable<readonly number[]>): void {
    for (const [x, y, ...values] of rows) {
      const tile = this.tile(x, y);
      chemistryTimers.forEach((field, index) => {
        tile[field] = values[index] ? this.time + values[index] : 0;
      });
      if (tile.crystal) this.crystals.add(tile);
      this.iceUntil = Math.max(this.iceUntil, tile.ice);
    }
  }
  checkpoint() {
    return {
      enabled: this.enabled,
      iceUntil: this.iceUntil,
      time: this.time,
      elapsed: this.elapsed,
      cursor: this.cursor,
      pending: [...this.pendingHeat.values()],
      rows: Array.from(this.active.values(), ({ tile }) => [
        tile.x,
        tile.y,
        ...chemistryTimers.map((field) => tile[field]),
      ]),
      crystals: Array.from(this.crystals, ({ x, y }) => [x, y]),
    };
  }
  resume(saved: ReturnType<ElementChemistry["checkpoint"]>): void {
    this.enabled = saved.enabled;
    this.iceUntil = saved.iceUntil;
    this.time = saved.time;
    this.elapsed = saved.elapsed;
    this.cursor = saved.cursor;
    for (const { x, y } of saved.pending) this.requestHeat(x, y);
    for (const [x, y, ...values] of saved.rows) {
      const tile = this.tile(x, y);
      chemistryTimers.forEach((field, i) => {
        tile[field] = values[i];
      });
    }
    for (const [x, y] of saved.crystals) this.crystals.add(this.tile(x, y));
  }
}
