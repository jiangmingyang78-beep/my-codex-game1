import { saveChecksum } from "@/core/rleSaveCodec";
import { scopedSaveKey } from "@/core/saveMigration";
import type { StorageLike } from "@/core/storage";
import { isAnchorAction } from "@/timeline/anchorHistory";
import { type Journal, progressOf, restoreJournal } from "@/timeline/events";
import { fields, id, integer, sameData } from "@/timeline/records";
import type { Command, Descent } from "@/timeline/types";
import { type Codecs, type Shard, versions } from "./codecs";

export type Pointer = {
  slot: "A" | "B";
  rev: number;
  payloadVersion: number;
  checksum: string;
};
export type Pointers = Record<Shard, Pointer | null>;
export type Intent = {
  txId: string;
  expectedRev: number;
  shard: Shard;
  commands?: readonly Command[];
} & (
  | { kind: "create" | "import" | "autosave"; descent?: never }
  | { kind: "transfer"; descent: Descent }
);
export type Pending = {
  intent: Intent;
  ticket: string;
  pointer: Pointer;
  source: string;
};
export type Publication = { txId: string; digest: string; rev: number };
export function manifest(
  scope: string,
  rev: number,
  active: Shard,
  shards: Pointers,
  journal: Journal,
  transactions: Publication[],
) {
  integer(rev);
  return {
    version: 6,
    scope,
    rev,
    active,
    shards,
    transactions,
    events: journal.events,
    cursor: journal.events.length,
    ...progressOf(journal),
  };
}
export type Manifest = ReturnType<typeof manifest>;
export function namespace(world: string, env: string) {
  id(world);
  id(env);
  return scopedSaveKey(
    `emberwood:v6:${encodeURIComponent(env)}:${encodeURIComponent(world)}`,
  );
}
export function pack(key: string, data: unknown) {
  return JSON.stringify({ data, checksum: saveChecksum([key, data]) });
}
function unpack(key: string, raw: string) {
  const envelope: unknown = JSON.parse(raw);
  fields(envelope, "data checksum");
  if (envelope.checksum !== saveChecksum([key, envelope.data]))
    throw new Error("bad checksum");
  return envelope.data;
}
export function shardName(value: unknown): asserts value is Shard {
  if (typeof value !== "string" || !Object.hasOwn(versions, value))
    throw new Error("invalid shard");
}
export function pointerFor(
  previous: Pointer | null,
  shard: Shard,
  rev: number,
  raw: string,
): Pointer {
  return {
    slot: previous?.slot === "A" ? "B" : "A",
    rev,
    payloadVersion: versions[shard],
    checksum: saveChecksum(raw),
  };
}
function checkPointer(
  p: unknown,
  shard: Shard,
  rev: number,
): asserts p is Pointer {
  fields(p, "slot rev payloadVersion checksum");
  integer(p.rev, 1, rev);
  if (
    (p.slot !== "A" && p.slot !== "B") ||
    p.payloadVersion !== versions[shard] ||
    typeof p.checksum !== "string"
  )
    throw new Error("bad shard pointer");
}
export function readManifest(
  raw: string,
  key: string,
  scope: string,
  world: string,
) {
  const data = unpack(key, raw);
  fields(
    data,
    "version scope rev active shards transactions events cursor activeForm relics receipts",
  );
  integer(data.rev);
  shardName(data.active);
  fields(data.shards, "adventure survival forest");
  for (const shard of Object.keys(versions) as Shard[]) {
    const p = data.shards[shard];
    if (p !== null) checkPointer(p, shard, data.rev);
  }
  const shards = data.shards as Pointers;
  if (
    shards[data.active]?.rev !== data.rev ||
    !Array.isArray(data.events) ||
    !Array.isArray(data.transactions)
  )
    throw new Error("invalid manifest");
  const seen = new Set<string>();
  let last = 0;
  for (const entry of data.transactions) {
    fields(entry, "txId digest rev");
    id(entry.txId);
    integer(entry.rev, last + 1, data.rev);
    if (seen.has(entry.txId) || typeof entry.digest !== "string")
      throw new Error("bad transaction");
    seen.add(entry.txId);
    last = entry.rev;
  }
  const journal = restoreJournal(world, data.events);
  const current = manifest(
    scope,
    data.rev,
    data.active,
    shards,
    journal,
    data.transactions,
  );
  if (
    last !== data.rev ||
    journal.events.some((e) => isAnchorAction(e) && !seen.has(e.commandId)) ||
    current.receipts.some((r) => !seen.has(r.request.txId)) ||
    !sameData(data, current)
  )
    throw new Error("inconsistent manifest");
  return { current, journal };
}
export function readShard(
  storage: StorageLike,
  scope: string,
  shard: Shard,
  p: Pointer,
  codecs: Codecs,
) {
  const key = `${scope}:${shard}:${p.slot}`;
  const raw = storage.getItem(key);
  if (raw === null || saveChecksum(raw) !== p.checksum)
    throw new Error("damaged shard");
  codecs[shard](raw);
  return raw;
}
export function readPending(key: string, raw: string) {
  const data = unpack(key, raw);
  fields(data, "ticket intent source pointer");
  id(data.ticket);
  const intent = data.intent;
  fields(intent, "kind txId expectedRev shard commands descent");
  id(intent.txId);
  integer(intent.expectedRev, 0);
  shardName(intent.shard);
  checkPointer(data.pointer, intent.shard, intent.expectedRev + 1);
  if (
    typeof data.source !== "string" ||
    typeof intent.kind !== "string" ||
    !["create", "import", "autosave", "transfer"].includes(intent.kind) ||
    (intent.kind === "transfer") !== Object.hasOwn(intent, "descent")
  )
    throw new Error("invalid pending");
  return data as Pending;
}
