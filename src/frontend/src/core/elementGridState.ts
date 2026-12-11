import config from "@/data/elements.json";
import type { LightSource } from "@/systems/world/lightGrid";
import {
  DirtyChunkManager,
  chunkCoordinate,
  chunkKey,
} from "./dirtyChunkManager";
import type { ElementAttributes } from "./elementAttributes";
import { ElementChemistry } from "./elementChemistry";
import { makeEvent } from "./events";
import {
  type FluidTerrain,
  LocalCellularAutomata,
} from "./localCellularAutomata";
import type { GameEvent } from "./types";
import { WorldExploration } from "./worldExploration";

export interface ElementTerrain extends FluidTerrain {
  attributes?(x: number, y: number): ElementAttributes;
  fireproof(x: number, y: number): boolean;
  flammable(x: number, y: number): boolean;
  snowy(x: number, y: number): boolean;
}
export interface ElementWeather {
  fireDecay: number;
  spreadMult: number;
  snowfall: number;
  moisture?: number;
}
export interface ElementCell {
  x: number;
  y: number;
  burning: number;
  intensity: number;
  depth: number;
  ignitedStep: number;
  heatedStep: number;
  scorched: number;
  meltedSnow: number;
  frostZone: number;
}
export const neighbors = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
export const tileNeighborhood = [
  [0, 0],
  ...neighbors,
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
export type RiposteElement = "ice" | "scorched" | "water";
export const elementalRules = config;
export const MAX_SCORCH_SEC = 60;
export const appearance = (t: ElementCell) =>
  t.burning
    ? "burning"
    : t.scorched
      ? "scorched"
      : t.frostZone
        ? "frost"
        : t.meltedSnow > 0
          ? "melted"
          : "clear";

/** World coordinates here are tile indices, including negative survival chunk coordinates. */
export class ElementGridState {
  protected readonly cells = new Map<number | string, ElementCell>();
  protected readonly fires = new Map<string, LightSource>();
  protected readonly dirtyChunks = new DirtyChunkManager(
    3,
    () => new Set<ElementCell>(),
  );
  protected readonly melted = new Set<ElementCell>();
  protected snowfall = false;
  readonly chemistry: ElementChemistry;
  readonly water = new LocalCellularAutomata();
  readonly exploration = new WorldExploration();
  protected generation = 0;
  protected remainder = 0;
  protected rng: number;
  constructor(
    readonly tileSize: number,
    seed = 0,
  ) {
    this.chemistry = new ElementChemistry(tileSize);
    this.rng = seed >>> 0;
  }
  lightRevision = 0;
  observePlayer(x: number, y: number, terrain: ElementTerrain): void {
    this.water.observe(x, y, terrain);
    this.exploration.reveal(x, y);
  }
  terrainChanged(x: number, y: number): void {
    this.water.terrainChanged(x, y);
    const tile = this.at(x, y);
    if (tile) this.activate(tile);
  }
  moistureAt(x: number, y: number, base: number): number {
    return Math.max(base, this.water.depthAt(x, y) / 255);
  }

  // Reload is a cold start: a burning tile leaves warm embers and no propagating front.
  toJSON() {
    return Array.from(this.cells.values(), (t) => [
      t.x,
      t.y,
      t.burning ? elementalRules.emberSec : t.scorched,
      t.meltedSnow,
      t.frostZone,
    ]);
  }
  get size() {
    return this.cells.size;
  }
  get lights() {
    return this.fires.values();
  }
  at(x: number, y: number) {
    if (Number.isInteger(x) && Number.isInteger(y))
      return this.cells.get(chunkKey(x, y));
  }
  surfaceAt(
    x: number,
    y: number,
    baseIce: boolean,
  ): RiposteElement | "burning" | undefined {
    const chemical = this.chemistry.get(x, y);
    if (chemical && chemical.ice > this.chemistry.time) return "ice";
    if (chemical && chemical.water > this.chemistry.time) return "water";
    const t = this.at(x, y);
    if (t?.burning) return "burning";
    if (t?.scorched) return "scorched";
    if (t?.frostZone) return "ice";
    if (t?.meltedSnow || this.water.isWading(x, y)) return "water";
    if (baseIce) return "ice";
  }
  protected cell(x: number, y: number) {
    const id = chunkKey(x, y);
    let t = this.cells.get(id);
    if (
      !t &&
      Number.isSafeInteger(x) &&
      Number.isSafeInteger(y) &&
      this.size < config.maxChangedTiles
    ) {
      t = {
        x,
        y,
        burning: 0,
        intensity: 0,
        depth: 0,
        ignitedStep: -1,
        heatedStep: -1,
        scorched: 0,
        meltedSnow: 0,
        frostZone: 0,
      };
      this.cells.set(id, t);
    }
    return t;
  }
  protected activate(tile: ElementCell) {
    const chunk = this.dirtyChunks.markCell(tile.x, tile.y);
    chunk.value.add(tile);
  }
  protected deactivate(tile: ElementCell) {
    this.dirtyChunks
      .at(chunkCoordinate(tile.x), chunkCoordinate(tile.y))
      ?.value.delete(tile);
  }
  protected event(
    type: string,
    t: ElementCell,
    events: GameEvent[],
    surface = appearance(t),
  ) {
    const visual =
      surface === "clear" && this.water.isWading(t.x, t.y) ? "melted" : surface;
    events.push(
      makeEvent(
        type,
        (t.x + 0.5) * this.tileSize,
        (t.y + 0.5) * this.tileSize,
        { surface: visual, tx: t.x, ty: t.y },
      ),
    );
  }
  replay(events: GameEvent[]) {
    for (const t of this.cells.values())
      this.event("element.changed", t, events);
  }
  ignite(
    x: number,
    y: number,
    terrain: ElementTerrain,
    events: GameEvent[],
    depth = 0,
  ) {
    if (
      this.fires.size >= config.maxActiveFireTiles ||
      depth > config.maxSpreadSteps ||
      terrain.fireproof(x, y)
    )
      return false;
    const t = this.cell(x, y);
    if (!t || t.burning || t.scorched) return false;
    t.ignitedStep = this.generation;
    this.activate(t);
    t.depth = depth;
    t.intensity = 1 - depth / (config.maxSpreadSteps + 2);
    t.burning = config.burnSec * t.intensity;
    t.frostZone = 0;
    const id = `${x},${y}`;
    this.lightRevision++;
    this.fires.set(id, {
      id: `element:${id}`,
      x: (x + 0.5) * this.tileSize,
      y: (y + 0.5) * this.tileSize,
      radius: this.tileSize * config.lightRadiusTiles * t.intensity,
    });
    this.event("element.changed", t, events);
    return true;
  }
  scorch(
    x: number,
    y: number,
    sec: number,
    terrain: ElementTerrain,
    events: GameEvent[],
  ): void {
    if (terrain.fireproof(x, y)) return;
    const t = this.cell(x, y);
    if (!t || t.burning) return;
    const before = appearance(t);
    t.scorched = Math.max(t.scorched, Math.min(MAX_SCORCH_SEC, sec));
    t.frostZone = 0;
    this.activate(t);
    if (before !== appearance(t)) this.event("element.changed", t, events);
  }
  /** Ends any active fire before applying the blast's final ground state. */
  blastGround(
    x: number,
    y: number,
    meltIce: boolean,
    events: GameEvent[],
  ): void {
    const t = this.cell(x, y);
    if (!t) return;
    const before = appearance(t);
    if (this.fires.delete(`${x},${y}`)) this.lightRevision++;
    t.burning = 0;
    t.intensity = 0;
    t.frostZone = 0;
    t.scorched = meltIce ? 0 : Math.max(t.scorched, config.emberSec);
    if (meltIce) {
      if (t.meltedSnow < 1) this.event("element.steam", t, events);
      t.meltedSnow = 1;
      this.melted.add(t);
      this.water.melt(x, y);
      t.heatedStep = this.generation;
      if (this.snowfall) this.activate(t);
      else this.deactivate(t);
    } else this.activate(t);
    if (before !== appearance(t)) this.event("element.changed", t, events);
  }
  freeze(
    x: number,
    y: number,
    terrain: ElementTerrain,
    events: GameEvent[],
    replaceHeat = false,
  ): void {
    if (terrain.fireproof(x, y)) return;
    const t = this.cell(x, y);
    if (!t || (!replaceHeat && (t.burning || t.scorched))) return;
    const before = appearance(t);
    if (this.fires.delete(`${x},${y}`)) this.lightRevision++;
    t.burning = 0;
    t.intensity = 0;
    t.scorched = 0;
    t.frostZone = config.frostSec;
    this.activate(t);
    if (before !== appearance(t)) this.event("element.changed", t, events);
  }
  speed(tx: number, ty: number, base: number, snowDepth: number) {
    const melted =
      Number(this.chemistry.isMeltwater(tx, ty)) ||
      (this.size && this.at(tx, ty)?.meltedSnow);
    return melted
      ? (base * (1 - 0.3 * snowDepth * (1 - melted))) / (1 - 0.3 * snowDepth)
      : base;
  }
}
