import { type ElementCell, ElementGridState } from "./elementGridState";
import { encodeRle } from "./rleSaveCodec";

// Positions and chunk frontiers keep insertion order. The numeric planes retain
// full precision, including generation -1 and fractional heat/water timers.
const planes = [
  "burning",
  "intensity",
  "depth",
  "ignitedStep",
  "heatedStep",
  "scorched",
  "meltedSnow",
  "frostZone",
] as const;

export class CheckpointGrid extends ElementGridState {
  checkpoint() {
    const cells = [...this.cells.values()];
    const index = new Map(cells.map((cell, i) => [cell, i]));
    const indices = (set: Set<ElementCell>) =>
      Array.from(set, (cell) => index.get(cell)!);
    return {
      positions: cells.map((cell) => [cell.x, cell.y]),
      planes: planes.map((field) =>
        encodeRle(cells.map((cell) => cell[field])),
      ),
      fires: [...this.fires],
      melted: indices(this.melted),
      chunks: Array.from(
        this.dirtyChunks.values(),
        (c) => [c.x, c.y, indices(c.value)] as const,
      ),
      schedule: this.dirtyChunks.schedule(),
      snowfall: this.snowfall,
      rng: this.rng,
      remainder: this.remainder,
      generation: this.generation,
      lightRevision: this.lightRevision,
      chemistry: this.chemistry.checkpoint(),
      water: this.water.checkpoint(),
      explored: this.exploration.save(),
      exploredRevision: this.exploration.revision,
    };
  }

  resume(saved: ReturnType<CheckpointGrid["checkpoint"]>) {
    const cells = saved.positions.map(([x, y]) => this.cell(x, y)!);
    planes.forEach((field, plane) => {
      const runs = saved.planes[plane];
      let row = 0;
      for (let i = 0; i < runs.length; i += 2) {
        const end = row + runs[i + 1];
        while (row < end) cells[row++][field] = runs[i];
      }
    });
    for (const [key, light] of saved.fires) this.fires.set(key, light);
    for (const i of saved.melted) this.melted.add(cells[i]);
    for (const [x, y, indices] of saved.chunks) {
      const chunk = this.dirtyChunks.ensure(x, y);
      for (const i of indices) chunk.value.add(cells[i]);
    }
    this.dirtyChunks.restoreSchedule(saved.schedule);
    this.snowfall = saved.snowfall;
    this.rng = saved.rng;
    this.remainder = saved.remainder;
    this.generation = saved.generation;
    this.lightRevision = saved.lightRevision;
    if (saved.chemistry) this.chemistry.resume(saved.chemistry);
    this.water.resume(saved.water);
    this.exploration.restore(saved.explored);
    this.exploration.revision = saved.exploredRevision;
  }
}
