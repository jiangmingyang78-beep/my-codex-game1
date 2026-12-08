export interface TraitDef<T extends object> {
  readonly create: () => T;
  readonly equal: (previous: Readonly<T>, next: Readonly<T>) => boolean;
}

export function defineTrait<T extends object>(
  create: () => T,
  equal?: TraitDef<T>["equal"],
): TraitDef<T> {
  const fields = Object.keys(create()) as (keyof T)[];
  return {
    create,
    equal:
      equal ??
      ((a, b) => {
        for (const key of fields) if (!Object.is(a[key], b[key])) return false;
        return true;
      }),
  };
}

type Slot = {
  draft: object;
  snapshot: Readonly<object> | null;
  version: number;
  listeners: Set<() => void>;
};
type Entity = Map<object, Slot>;

/** Dense by trait within each entity. Drafts are reusable, snapshots survive React concurrent reads. */
export class TraitWorld {
  private readonly entities = new Map<number, Entity>();
  private readonly pending = new Set<Slot>();
  private depth = 0;

  private slot<T extends object>(entity: number, trait: TraitDef<T>): Slot {
    let table = this.entities.get(entity);
    if (!table) {
      table = new Map();
      this.entities.set(entity, table);
    }
    let slot = table.get(trait);
    if (!slot) {
      slot = {
        draft: trait.create(),
        snapshot: null,
        version: 0,
        listeners: new Set(),
      };
      table.set(trait, slot);
    }
    return slot;
  }

  draft<T extends object>(entity: number, trait: TraitDef<T>): T {
    return this.slot(entity, trait).draft as T;
  }

  read<T extends object>(
    entity: number,
    trait: TraitDef<T>,
  ): Readonly<T> | null {
    return (this.entities.get(entity)?.get(trait)?.snapshot ??
      null) as Readonly<T> | null;
  }

  version<T extends object>(entity: number, trait: TraitDef<T>): number {
    return this.entities.get(entity)?.get(trait)?.version ?? 0;
  }

  subscribe<T extends object>(
    entity: number,
    trait: TraitDef<T>,
    listener: () => void,
  ): () => void {
    const slot = this.slot(entity, trait);
    slot.listeners.add(listener);
    return () => {
      slot.listeners.delete(listener);
    };
  }

  commit<T extends object>(entity: number, trait: TraitDef<T>): boolean {
    const slot = this.slot(entity, trait);
    const draft = slot.draft as T;
    if (slot.snapshot && trait.equal(slot.snapshot as T, draft)) return false;
    slot.snapshot = Object.freeze({ ...draft });
    this.enqueue(slot);
    return true;
  }

  clear<T extends object>(entity: number, trait: TraitDef<T>): void {
    const slot = this.entities.get(entity)?.get(trait);
    if (slot?.snapshot) {
      slot.snapshot = null;
      this.enqueue(slot);
    }
  }

  clearEntity(entity: number): void {
    const table = this.entities.get(entity);
    if (!table) return;
    this.begin();
    for (const slot of table.values()) {
      if (!slot.snapshot) continue;
      slot.snapshot = null;
      this.enqueue(slot);
    }
    this.end();
  }

  begin(): void {
    this.depth++;
  }

  end(): void {
    if (--this.depth === 0) this.flush();
  }

  private enqueue(slot: Slot): void {
    slot.version++;
    this.pending.add(slot);
    if (this.depth === 0) this.flush();
  }

  private flush(): void {
    this.depth++;
    try {
      while (this.pending.size) {
        for (const slot of this.pending) {
          this.pending.delete(slot);
          for (const listener of slot.listeners) listener();
        }
      }
    } finally {
      this.depth--;
    }
  }
}
