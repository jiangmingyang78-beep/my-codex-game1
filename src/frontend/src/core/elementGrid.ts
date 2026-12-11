import { CheckpointGrid } from "./checkpointGrid";
import { chemistryWaterTerrain } from "./chemistryReactions";
import { chunkKey } from "./dirtyChunkManager";
import {
  adventureTileAttributes,
  fireTemperature,
  resolveElementReaction,
  snowAttributes,
  vegetationAttributes,
  wetSurfaceAttributes,
} from "./elementAttributes";
import { readElementRows, validElementRows } from "./elementGridArchive";
import {
  type ElementCell,
  type ElementTerrain,
  type ElementWeather,
  MAX_SCORCH_SEC,
  appearance,
  elementalRules as config,
  neighbors,
} from "./elementGridState";
import { makeEvent } from "./events";
import { type WorldLayers, packSparse, unpackSparse } from "./rleSaveCodec";
import { nextRandom } from "./rng";
import type { GameEvent } from "./types";

export {
  elementalRules,
  neighbors,
  tileNeighborhood,
  type ElementTerrain,
  type ElementWeather,
  type RiposteElement,
} from "./elementGridState";

function terrainAttributes(terrain: ElementTerrain, x: number, y: number) {
  const attributes = terrain.attributes?.(x, y);
  if (attributes) return attributes;
  const dry = terrain.flammable(x, y)
    ? vegetationAttributes
    : adventureTileAttributes("floor");
  const surface = terrain.snowy(x, y) ? snowAttributes : dry;
  return { ...surface, moisture: 0, flammability: dry.flammability };
}

const frostAttributes = adventureTileAttributes("ice");

export class ElementGrid extends CheckpointGrid {
  private readonly adjacent = new Array<typeof frostAttributes>(4).fill(
    frostAttributes,
  );
  private readonly reaction = {
    flammability: 0,
    extinguished: false,
    melts: false,
  };

  advance(
    dt: number,
    climate: ElementWeather | (() => ElementWeather),
    terrain: ElementTerrain,
    events: GameEvent[],
    afterTick?: () => void,
  ) {
    if (
      (!this.size &&
        !this.water.activeChunks &&
        !this.dirtyChunks.activeCount) ||
      !Number.isFinite(dt) ||
      dt <= 0
    )
      return;
    this.remainder += dt;
    if (this.remainder < config.stepSec) return;
    const weather = typeof climate === "function" ? climate() : climate;
    if (weather.snowfall > 0 && !this.snowfall) {
      for (const tile of this.melted) this.activate(tile);
    }
    this.snowfall = weather.snowfall > 0;
    if (
      !this.dirtyChunks.activeCount &&
      !this.water.activeChunks &&
      !afterTick
    ) {
      this.remainder %= config.stepSec;
      return;
    }
    while (this.remainder >= config.stepSec) {
      this.remainder -= config.stepSec;
      this.generation++;
      for (const chunk of this.dirtyChunks.begin()) {
        const occupied = chunk.value.size;
        for (const t of chunk.value) {
          if (t.ignitedStep !== this.generation)
            this.step(t, weather, terrain, events);
        }
        this.dirtyChunks.settled(chunk, chunk.value.size > 0);
        if (!occupied && chunk.quietTicks >= 3) this.dirtyChunks.remove(chunk);
      }
      this.water.step(
        chemistryWaterTerrain(terrain, this.chemistry),
        (x, y, wet) => this.emitWater(x, y, wet, events),
      );
      afterTick?.();
    }
    if (!this.size && !this.water.activeChunks) this.remainder = 0;
  }
  replay(events: GameEvent[]): void {
    super.replay(events);
    this.water.replay((x, y, wet) => this.emitWater(x, y, wet, events));
  }
  private emitWater(
    x: number,
    y: number,
    wet: boolean,
    events: GameEvent[],
  ): void {
    const tile = this.at(x, y);
    if (tile && appearance(tile) !== "clear") return;
    events.push(
      makeEvent(
        "element.changed",
        (x + 0.5) * this.tileSize,
        (y + 0.5) * this.tileSize,
        { surface: wet ? "melted" : "clear", tx: x, ty: y },
      ),
    );
  }

  /** Turns validated snow or thin ice into meltwater using the existing save row. */
  meltGround(x: number, y: number, events: GameEvent[], steam = true): void {
    const t = this.cell(x, y);
    if (t) this.meltTile(t, events, steam);
  }
  private meltTile(t: ElementCell, events: GameEvent[], steam: boolean) {
    t.heatedStep = this.generation;
    if (t.meltedSnow === 1 && !t.frostZone) return;
    const before = appearance(t);
    if (steam && t.meltedSnow === 0) this.event("element.steam", t, events);
    t.meltedSnow = 1;
    this.melted.add(t);
    if (this.snowfall) this.activate(t);
    this.water.melt(t.x, t.y);
    t.frostZone = 0;
    if (before !== appearance(t)) this.event("element.changed", t, events);
  }
  private step(
    t: ElementCell,
    w: ElementWeather,
    terrain: ElementTerrain,
    events: GameEvent[],
  ) {
    const dt = config.stepSec;
    const before = appearance(t);
    if (t.burning) {
      const air = this.moistureAt(t.x, t.y, w.moisture ?? 0);
      const source = terrainAttributes(terrain, t.x, t.y);
      const heat = fireTemperature(t.intensity);
      let neighborhood = 0;
      for (let i = 0; i < neighbors.length; i++) {
        const [dx, dy] = neighbors[i];
        const x = t.x + dx;
        const y = t.y + dy;
        const cell = this.at(x, y);
        const attributes = cell?.frostZone
          ? frostAttributes
          : terrain.attributes && cell?.meltedSnow
            ? wetSurfaceAttributes
            : terrainAttributes(terrain, x, y);
        this.adjacent[i] = attributes;
        neighborhood = Math.max(
          neighborhood,
          this.moistureAt(x, y, attributes.moisture),
        );
      }
      const reaction = resolveElementReaction(
        source,
        air,
        neighborhood,
        heat,
        this.reaction,
      );
      t.burning = reaction.extinguished
        ? 0
        : Math.max(0, t.burning - dt * w.fireDecay);
      if (!t.burning) {
        this.lightRevision++;
        this.fires.delete(`${t.x},${t.y}`);
        t.scorched = config.emberSec;
        this.chemistry.extinguished(t.x, t.y);
        t.intensity = 0;
      } else {
        if (reaction.melts) this.meltTile(t, events, true);
        for (let i = 0; i < neighbors.length; i++) {
          const [dx, dy] = neighbors[i];
          const x = t.x + dx;
          const y = t.y + dy;
          const neighbor = resolveElementReaction(
            this.adjacent[i],
            air,
            Math.max(source.moisture, neighborhood),
            heat,
            this.reaction,
          );
          if (neighbor.melts) this.meltGround(x, y, events);
          const chance =
            config.spreadChance *
            w.spreadMult *
            t.intensity *
            neighbor.flammability;
          if (
            t.depth >= config.maxSpreadSteps ||
            this.fires.size >= config.maxActiveFireTiles ||
            chance <= 0 ||
            neighbor.extinguished
          )
            continue;
          const roll = nextRandom(this.rng);
          this.rng = roll.state;
          if (roll.value < chance)
            this.ignite(x, y, terrain, events, t.depth + 1);
        }
      }
    } else {
      t.scorched = Math.max(0, t.scorched - dt);
      t.frostZone = Math.max(0, t.frostZone - dt);
      if (!t.scorched && t.heatedStep !== this.generation)
        t.meltedSnow = Math.max(0, t.meltedSnow - w.snowfall * dt);
    }
    const surface = appearance(t);
    if (before !== surface) this.event("element.changed", t, events, surface);
    if (!t.meltedSnow) this.melted.delete(t);
    if (
      !t.burning &&
      !t.scorched &&
      !t.frostZone &&
      !(this.snowfall && t.meltedSnow)
    )
      this.deactivate(t);
    if (surface === "clear") {
      this.cells.delete(chunkKey(t.x, t.y));
    }
  }
  saveLayers(): WorldLayers {
    const chemistry = packSparse(this.chemistry.rows(), 6);
    return {
      ...(chemistry.length ? { chemistry } : {}),
      elements: packSparse(this.toJSON(), 3),
      water: this.water.save(),
      explored: this.exploration.save(),
    };
  }

  static fromLayers(
    raw: unknown,
    layers: WorldLayers,
    tileSize: number,
    seed: number,
  ) {
    const grid = ElementGrid.restoreRows(
      readElementRows(raw, layers),
      tileSize,
      seed,
    );
    grid.water.restore(layers.water ?? []);
    if (layers.chemistry)
      grid.chemistry.load(unpackSparse(layers.chemistry, 6));
    grid.exploration.restore(layers.explored ?? []);
    return grid;
  }

  static restore(raw: unknown, tileSize: number, seed: number) {
    return ElementGrid.restoreRows(readElementRows(raw, {}), tileSize, seed);
  }

  private static restoreRows(
    raw: Iterable<unknown>,
    tileSize: number,
    seed: number,
  ) {
    const grid = new ElementGrid(tileSize, seed);
    for (const [x, y, embers, melt, frost] of validElementRows(raw)) {
      const t = grid.cell(x, y);
      if (t) {
        t.scorched = Math.max(0, Math.min(MAX_SCORCH_SEC, embers));
        t.meltedSnow = Math.max(0, Math.min(1, melt));
        t.frostZone = t.scorched
          ? 0
          : Math.max(0, Math.min(config.frostSec, frost));
        if (t.meltedSnow) grid.melted.add(t);
        if (t.scorched || t.frostZone) grid.activate(t);
      }
    }
    return grid;
  }
}
