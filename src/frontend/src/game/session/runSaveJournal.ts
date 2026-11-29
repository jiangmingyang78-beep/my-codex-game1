import type { CommittedRunRevision, StorageLike } from "@/core";

interface SlotChange {
  key: string;
  before: string | null;
  after: string | null;
}

export interface RunRevisionRecord extends CommittedRunRevision {
  pending?: SlotChange[];
}

export interface RevisionStore {
  revision?: RunRevisionRecord;
  publish(revision: RunRevisionRecord | undefined): Promise<void>;
}

export function stageRunSlots(storage: StorageLike) {
  const changes = new Map<string, SlotChange>();
  const change = (key: string, after: string | null) => {
    const previous = changes.get(key);
    changes.set(key, {
      key,
      before: previous ? previous.before : storage.getItem(key),
      after,
    });
  };
  const staged: StorageLike = {
    getItem: (key) => {
      const pending = changes.get(key);
      return pending ? pending.after : storage.getItem(key);
    },
    setItem: change,
    removeItem: (key) => change(key, null),
  };
  return { staged, changes };
}

/** Preflights both slots, then replays only changes which have yet to apply. */
export function applyRunJournal(
  storage: StorageLike,
  changes: SlotChange[],
  slots: readonly string[],
): void {
  if (!Array.isArray(changes) || changes.length > slots.length)
    throw new Error("Invalid Adventure save journal");
  const remaining: SlotChange[] = [];
  const seen = new Set<string>();
  for (const change of changes) {
    const { key, before, after } = change;
    if (
      !slots.includes(key) ||
      seen.has(key) ||
      (before !== null && typeof before !== "string") ||
      (after !== null && typeof after !== "string")
    )
      throw new Error("Invalid Adventure save journal");
    seen.add(key);
    const current = storage.getItem(key);
    if (current === after) continue;
    if (current !== before)
      throw new Error("Adventure save slots changed before recovery");
    remaining.push(change);
  }
  for (const { key, after } of remaining) {
    if (after === null) storage.removeItem(key);
    else storage.setItem(key, after);
  }
}
