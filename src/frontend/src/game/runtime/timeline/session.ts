import {
  type Machine,
  initialMachine,
  transition,
} from "@/timeline/descentMachine";
import { dispatch, newWorld } from "@/timeline/events";
import { immutable } from "@/timeline/records";
import type {
  LockPort,
  StoragePort,
  WorldCheckpoint,
} from "@/timeline/storagePort";
import type { Command, Descent, DeviceProgress } from "@/timeline/types";
import { browserLocks, browserStorage } from "./browserStorage";
import { checkpoint } from "./checkpoint";

export function openTimeline(
  worldId: string,
  device: DeviceProgress,
  storage: StoragePort = browserStorage(device),
  locks: LockPort = browserLocks,
) {
  async function save(previous: WorldCheckpoint | null, machine: Machine) {
    const next = checkpoint(machine, (previous?.revision ?? 0) + 1);
    if (
      !(await storage.compareAndSwap(worldId, previous?.revision ?? null, next))
    )
      throw new Error("timeline revision conflict");
    return next;
  }

  // Before COMMIT roll back the intent. After COMMIT only finish activation.
  // Recovery itself is restartable, including a crash while persisting RECOVERING.
  async function recover() {
    let current = await storage.read(worldId);
    if (!current) return save(null, initialMachine(newWorld(worldId)));
    const machine = current.machine;
    if (!("pending" in machine)) return current;
    const txId = machine.pending.txId;
    if (machine.phase !== "RECOVERING") {
      current = await save(
        current,
        transition(machine, { type: "interrupt", txId }, device).state,
      );
    }
    const resumed = transition(
      current.machine,
      { type: "recover", txId },
      device,
    ).state;
    const type = resumed.phase === "COMMIT" ? "activate" : "abort";
    return save(current, transition(resumed, { type, txId }, device).state);
  }

  return {
    load: () => locks.withWorldLock(worldId, recover),
    apply(commands: readonly Command[], revision: number) {
      const input = immutable(commands);
      return locks.withWorldLock(worldId, async () => {
        const current = await recover();
        if (revision !== current.revision)
          throw new Error("timeline revision conflict");
        const journal = dispatch(current.machine.journal, input);
        return journal === current.machine.journal
          ? current
          : save(current, initialMachine(journal));
      });
    },
    descend(request: Descent, revision: number) {
      const input = immutable(request);
      return locks.withWorldLock(worldId, async () => {
        let current = await recover();
        const prepared = transition(
          current.machine,
          { type: "prepare", request: input },
          device,
        );
        if (prepared.receipt)
          return {
            checkpoint: current,
            receipt: prepared.receipt,
            replayed: true,
          };
        if (revision !== current.revision)
          throw new Error("timeline revision conflict");
        current = await save(current, prepared.state);
        const txId = input.txId;
        for (const type of ["stage", "commit", "activate"] as const) {
          current = await save(
            current,
            transition(current.machine, { type, txId }, device).state,
          );
        }
        return {
          checkpoint: current,
          receipt: transition(current.machine, { type: "replay", txId }, device)
            .receipt,
          replayed: false,
        };
      });
    },
  };
}
