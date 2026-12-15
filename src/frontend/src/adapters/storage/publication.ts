import { saveChecksum } from "@/core/rleSaveCodec";
import { type Journal, commitDescent, dispatch } from "@/timeline/events";
import { id, integer } from "@/timeline/records";
import type { DeviceProgress } from "@/timeline/types";
import {
  type Intent,
  type Manifest,
  type Pending,
  manifest,
  shardName,
} from "./manifest";

export type Base = {
  current: Manifest | null;
  journal: Journal;
  raw: string | null;
};

export function fingerprint(intent: Intent, checksum: string) {
  return saveChecksum([
    intent.kind,
    intent.shard,
    intent.commands ?? [],
    intent.descent,
    checksum,
  ]);
}

export function plan(
  base: Base,
  scope: string,
  pending: Pending,
  device: DeviceProgress,
) {
  const { current, journal } = base;
  const { intent, pointer } = pending;
  const { expectedRev, kind, txId, shard, descent } = intent;
  id(txId);
  integer(expectedRev, 0);
  shardName(shard);
  if (
    expectedRev !== (current?.rev ?? 0) ||
    pending.source !== saveChecksum(base.raw)
  )
    throw new Error("stale revision");
  if (kind === "create" && current) throw new Error("world exists");
  if (kind === "autosave" && current?.active !== shard)
    throw new Error("inactive shard");
  if (kind === "import" && current && current.active !== shard)
    throw new Error("use transfer");
  let next = dispatch(journal, intent.commands ?? []);
  if (kind === "transfer") {
    if (!current || current.active === shard || descent.txId !== txId)
      throw new Error("invalid transfer");
    next = commitDescent(next, descent, device);
  }
  const rev = expectedRev + 1;
  const shards = current?.shards ?? {
    adventure: null,
    survival: null,
    forest: null,
  };
  const tx = { txId, digest: fingerprint(intent, pointer.checksum), rev };
  return manifest(scope, rev, shard, { ...shards, [shard]: pointer }, next, [
    ...(current?.transactions ?? []),
    tx,
  ]);
}
