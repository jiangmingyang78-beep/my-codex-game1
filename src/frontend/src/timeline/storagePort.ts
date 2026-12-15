import type { Machine } from "./descentMachine";
import type { Ecology } from "./projections/futureEcology";

export interface WorldCheckpoint {
  readonly revision: number;
  readonly machine: Machine;
  readonly ecology: Ecology;
}

export interface StoragePort {
  read(worldId: string): Promise<WorldCheckpoint | null>;
  /** Persist each boundary atomically, including all receipts. Null expects a new world. */
  compareAndSwap(
    worldId: string,
    expectedRevision: number | null,
    next: WorldCheckpoint,
  ): Promise<boolean>;
}
export interface LockPort {
  withWorldLock<T>(worldId: string, work: () => Promise<T>): Promise<T>;
}
