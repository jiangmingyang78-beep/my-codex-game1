import type { GameEvent, RunState, Systems } from "@/core/types";

type SnapshotValue<T> = T extends ReadonlySet<infer V>
  ? ReadonlySet<SnapshotValue<V>>
  : T extends readonly (infer V)[]
    ? readonly SnapshotValue<V>[]
    : T extends object
      ? { readonly [K in keyof T]: SnapshotValue<T[K]> }
      : T;

/** The store owns the live rule state and unconsumed events for one run. */
export class SimulationState {
  private queue: GameEvent[] = [];
  readonly systems: Systems;

  constructor(
    private readonly run: RunState,
    systems: Systems,
  ) {
    this.systems = { ...systems };
  }

  /** Live read view for existing presentation code. Use snapshot for retained copies. */
  get view(): Readonly<RunState> {
    return this.run;
  }

  apply(update: (state: RunState, systems: Systems) => GameEvent[]): void {
    for (const event of update(this.run, this.systems)) this.queue.push(event);
  }

  drainEvents(): GameEvent[] {
    const events = this.queue;
    this.queue = [];
    return events;
  }

  snapshot(ticks: number) {
    const { elements, ...run } = this.run;
    const { world } = this.systems;
    const snapshot = {
      ticks,
      run: { ...run, elements: elements.toJSON() },
      world: {
        widthTiles: world.widthTiles,
        heightTiles: world.heightTiles,
        tileSize: world.tileSize,
        tiles: Array.from(world.tiles),
        objects: world.objectList,
        regions: world.regions,
      },
      events: this.queue,
    };
    return structuredClone(snapshot) as SnapshotValue<typeof snapshot>;
  }
}
