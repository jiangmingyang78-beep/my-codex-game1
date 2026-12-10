import {
  type MachineState,
  type ProcessRecipe,
  type ProcessSpec,
  advanceMachine,
} from "./machineProcessing";

type Kind = "container" | "machine" | "path";

export interface AutomationCell {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly kind: Kind;
}

export interface MachineGroup {
  readonly id: string;
  readonly cells: readonly AutomationCell[];
  readonly containers: readonly AutomationCell[];
  readonly machines: readonly AutomationCell[];
}

const orthogonal = [
  [0, -1],
  [-1, 0],
  [1, 0],
  [0, 1],
] as const;
const diagonal = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
const key = (x: number, y: number) => `${x},${y}`;
const compareCells = (a: AutomationCell, b: AutomationCell) =>
  a.y - b.y || a.x - b.x;

export class FloodFillAutomationSystem {
  private readonly cells = new Map<string, AutomationCell>();
  private readonly membership = new Map<string, MachineGroup>();
  private readonly components = new Map<string, MachineGroup>();
  private readonly active = new Map<string, MachineGroup>();
  private readonly offsets;
  revision = 0;

  constructor(neighborhood: 4 | 8) {
    this.offsets =
      neighborhood === 4 ? orthogonal : [...orthogonal, ...diagonal];
  }

  groups(): Iterable<MachineGroup> {
    return this.components.values();
  }

  processingGroups(): Iterable<MachineGroup> {
    return this.active.values();
  }

  at(x: number, y: number): MachineGroup | undefined {
    return this.membership.get(key(x, y));
  }

  reset(cells: Iterable<AutomationCell>): void {
    this.cells.clear();
    this.membership.clear();
    this.components.clear();
    this.active.clear();
    for (const cell of cells) this.cells.set(key(cell.x, cell.y), cell);
    for (const id of this.cells.keys()) this.fill(id);
    this.revision++;
  }

  /** Invalidate only components touching the changed coordinate. */
  set(x: number, y: number, next?: Pick<AutomationCell, "id" | "kind">): void {
    const id = key(x, y);
    const previous = this.cells.get(id);
    if (previous?.kind === next?.kind && previous?.id === next?.id) return;

    const touched = new Set<MachineGroup>();
    const collect = (group: MachineGroup | undefined) => {
      if (group) touched.add(group);
    };
    collect(this.membership.get(id));
    for (const [dx, dy] of this.offsets) collect(this.at(x + dx, y + dy));
    for (const group of touched) {
      this.components.delete(group.id);
      this.active.delete(group.id);
      for (const cell of group.cells)
        this.membership.delete(key(cell.x, cell.y));
    }

    if (next) this.cells.set(id, { ...next, x, y });
    else this.cells.delete(id);

    this.fill(id);
    for (const group of touched) {
      for (const cell of group.cells) this.fill(key(cell.x, cell.y));
    }
    this.revision++;
  }

  private fill(from: string): void {
    const start = this.cells.get(from);
    if (!start || this.membership.has(from)) return;

    const cells = [start];
    const containers: AutomationCell[] = [];
    const machines: AutomationCell[] = [];
    const visited = new Set([from]);
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (cell.kind === "container") containers.push(cell);
      if (cell.kind === "machine") machines.push(cell);
      for (const [dx, dy] of this.offsets) {
        const id = key(cell.x + dx, cell.y + dy);
        const next = this.cells.get(id);
        if (!next || visited.has(id)) continue;
        visited.add(id);
        cells.push(next);
      }
    }

    cells.sort(compareCells);
    containers.sort(compareCells);
    machines.sort(compareCells);
    const group = {
      id: key(cells[0].x, cells[0].y),
      cells,
      containers,
      machines,
    };
    for (const id of visited) this.membership.set(id, group);
    this.components.set(group.id, group);
    if (machines.length) this.active.set(group.id, group);
  }
}

type MachinePlant = {
  state: MachineState;
  spec: ProcessSpec;
  recipe: ProcessRecipe;
  freeOfferingEvery?: number;
};
type Capacity = { stackSize: number; chestTypes: number };

export class MachineGroupScheduler {
  private elapsed = 0;
  private readonly containers: MachineState[] = [];
  activityRevision = 0;

  constructor(
    private readonly topology: FloodFillAutomationSystem,
    private readonly interval: number,
    private readonly capacity: Capacity,
  ) {}

  step(
    dt: number,
    readMachine: (cell: AutomationCell) => MachinePlant,
    readContainer: (cell: AutomationCell) => MachineState,
  ): boolean {
    if (!(dt > 0) || !Number.isFinite(dt)) return false;
    this.elapsed += dt;
    let exhausted = false;
    const { containers } = this;
    while (this.elapsed + 1e-9 >= this.interval) {
      this.elapsed = Math.max(0, this.elapsed - this.interval);
      for (const group of this.topology.processingGroups()) {
        containers.length = 0;
        for (const cell of group.containers)
          containers.push(readContainer(cell));
        for (const cell of group.machines) {
          const { state, spec, recipe, freeOfferingEvery } = readMachine(cell);
          const previous = state.job;
          const wasWorking = state.hp > 0;
          advanceMachine(
            state,
            spec,
            recipe,
            containers,
            this.interval,
            this.capacity,
            freeOfferingEvery,
          );
          const isWorking = state.hp > 0;
          if (state.job !== previous || wasWorking !== isWorking)
            this.activityRevision++;
          exhausted ||= wasWorking && !isWorking;
        }
      }
    }
    containers.length = 0;
    return exhausted;
  }
}
