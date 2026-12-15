import { saveChecksum } from "@/core/rleSaveCodec";
import { type Machine, restoreMachine } from "@/timeline/descentMachine";
import {
  futureEcology,
  initialEcology,
} from "@/timeline/projections/futureEcology";
import { fields, id, integer, sameData } from "@/timeline/records";
import type { WorldCheckpoint } from "@/timeline/storagePort";
import type { DeviceProgress } from "@/timeline/types";

export function checkpoint(
  machine: Machine,
  revision: number,
): WorldCheckpoint {
  integer(revision);
  const journal = machine.journal;
  const day = journal.events.at(-1)?.presentDay ?? 1;
  return {
    revision,
    machine,
    ecology: futureEcology(initialEcology(journal.worldId), journal, day),
  };
}

export function encode(value: WorldCheckpoint) {
  const data = { version: 1, ...value };
  return JSON.stringify({ data, checksum: saveChecksum(data) });
}

// Never treat an unreadable or newer save as an empty world.
export function decode(
  worldId: string,
  raw: unknown,
  device: DeviceProgress,
): WorldCheckpoint {
  id(worldId);
  if (typeof raw !== "string") throw new Error("invalid timeline record");
  const envelope: unknown = JSON.parse(raw);
  fields(envelope, "data checksum");
  const data = envelope.data;
  fields(data, "version revision machine ecology");
  if (data.version !== 1 || saveChecksum(data) !== envelope.checksum)
    throw new Error("invalid timeline version or checksum");
  integer(data.revision);
  const value = checkpoint(
    restoreMachine(worldId, data.machine, device),
    data.revision,
  );
  if (!sameData(value.ecology, data.ecology))
    throw new Error("inconsistent ecology");
  return value;
}
