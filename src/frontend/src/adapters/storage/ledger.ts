import { saveChecksum } from "@/core/rleSaveCodec";
import { fields, id, integer } from "@/timeline/records";
import { canonicalize } from "./jcs";
import type { Intent, Manifest } from "./manifest";
import { sha256 } from "./sha256";

// S-05: JCS removes key-order conflicts on retry. R-03: each link binds the
// original batch and event interval to detect corruption or a replaced tail.
// An unkeyed local consistency check, not authentication. A writer able to
// replace the entire chain can replace the evidence too. Never seal old data.
export type Publication = { txId: string; digest: string; rev: number } & {
  batch?: string;
  end?: number;
  hash?: string;
};
export type Boundary = {
  schemaVersion: 1;
  chainStartRev: number;
  legacyCursor: number;
  prefix: "legacy-unverified" | null;
};

function original(intent: Intent, checksum: string) {
  return [
    intent.kind,
    intent.shard,
    intent.commands ?? [],
    intent.descent ?? null,
    checksum,
  ];
}

export function canonicalBatchDigest(intent: Intent, checksum: string) {
  return sha256(canonicalize(original(intent, checksum)));
}

export function matches(tx: Publication, intent: Intent, checksum: string) {
  return (
    tx.digest ===
    (tx.hash
      ? canonicalBatchDigest(intent, checksum)
      : saveChecksum(original(intent, checksum)))
  );
}

// Commit to the exact request (via its digest), including duplicate deliveries,
// and the ordered, possibly empty event interval actually emitted by the batch.
function link(
  scope: string,
  boundary: Boundary,
  prevHash: string | null,
  tx: Publication,
  from: number,
  events: readonly unknown[],
) {
  return sha256(
    canonicalize([
      boundary,
      scope,
      prevHash,
      tx.rev,
      tx.txId,
      tx.digest,
      from,
      tx.end,
      events.slice(from, tx.end),
    ]),
  );
}

export function seal(
  scope: string,
  current: Manifest | null,
  intent: Intent,
  checksum: string,
  events: readonly unknown[],
) {
  const rev = intent.expectedRev + 1;
  const from = current?.cursor ?? 0;
  const ledger: Boundary = current?.ledger ?? {
    schemaVersion: 1,
    chainStartRev: rev,
    legacyCursor: from,
    prefix: current ? "legacy-unverified" : null,
  };
  const previous = current?.transactions ?? [];
  const batch = canonicalize(original(intent, checksum));
  const tx: Publication = {
    txId: intent.txId,
    rev,
    end: events.length,
    batch,
    digest: sha256(batch),
  };
  tx.hash = link(
    scope,
    ledger,
    previous.at(-1)?.hash ?? null,
    tx,
    from,
    events,
  );
  return { ledger, transactions: [...previous, tx] };
}

function boundary(
  value: unknown,
  rev: number,
  length: number,
): Boundary | undefined {
  if (value === undefined) return;
  fields(value, "schemaVersion chainStartRev legacyCursor prefix");
  integer(value.chainStartRev, 1, rev);
  integer(value.legacyCursor, 0, length);
  const legacy = value.chainStartRev > 1;
  if (
    value.schemaVersion !== 1 ||
    value.prefix !== (legacy ? "legacy-unverified" : null) ||
    (!legacy && value.legacyCursor !== 0)
  )
    throw new Error("invalid chain boundary");
  return value as Boundary;
}

// PRE-UPCAST. Use only stored canonical request bytes and original event JSON.
// Future additive fields participate in JCS. Read-model upgrades run afterwards.
export function verifyLedger(
  scope: string,
  rev: number,
  metadata: unknown,
  entries: unknown[],
  events: unknown[],
) {
  const ledger = boundary(metadata, rev, events.length);
  const seen = new Set<string>();
  let last = 0;
  let from = ledger?.legacyCursor ?? 0;
  let prevHash: string | null = null;
  for (const tx of entries) {
    fields(tx, "txId digest rev batch end hash");
    id(tx.txId);
    integer(tx.rev, last + 1, rev);
    if (seen.has(tx.txId) || typeof tx.digest !== "string")
      throw new Error("bad transaction");
    if (!ledger || tx.rev < ledger.chainStartRev) {
      fields(tx, "txId digest rev");
      if (!/^[0-9a-f]{8}$/.test(tx.digest)) throw new Error("missing chain");
    } else {
      integer(tx.end, from, events.length);
      if (
        tx.rev !== last + 1 ||
        (!prevHash && tx.rev !== ledger.chainStartRev) ||
        typeof tx.batch !== "string" ||
        sha256(tx.batch) !== tx.digest ||
        typeof tx.hash !== "string" ||
        tx.hash !==
          link(scope, ledger, prevHash, tx as Publication, from, events)
      )
        throw new Error("inconsistent manifest: batch chain");
      prevHash = tx.hash;
      from = tx.end;
    }
    seen.add(tx.txId);
    last = tx.rev;
  }
  if (last !== rev || (ledger && (!prevHash || from !== events.length)))
    throw new Error("inconsistent manifest: chain coverage");
  return { seen, ledger };
}
