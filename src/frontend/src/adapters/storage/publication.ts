import type { ContentFlags } from "@/core/features/flags";
import { saveChecksum } from "@/core/rleSaveCodec";
import { isAnchorAction } from "@/timeline/anchorHistory";
import {
  type Journal,
  commitDescent,
  dispatch,
  expandSlots,
} from "@/timeline/events";
import { id, integer, sameData } from "@/timeline/records";
import type { DeviceProgress, Past } from "@/timeline/types";
import type { Codecs, Shard } from "./codecs";
import { seal } from "./ledger";
import {
  type Intent,
  type Manifest,
  type Pending,
  manifest,
  shardName,
} from "./manifest";

// The existing, checksummed ticket travels with the candidate. Untagged
// tickets (including older ones) never opt in on the destination page.
const expansion = "g3-expand.";
export type Base = {
  current: Manifest | null;
  journal: Journal;
  raw: string | null;
};

function plan(
  base: Base,
  pending: Pending,
  device: () => DeviceProgress,
  flags: ContentFlags | undefined,
  resumesPast: (form: Past) => boolean,
) {
  const { current, journal } = base;
  const { intent } = pending;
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
  for (const command of intent.commands ?? []) {
    if (isAnchorAction(command)) {
      if (
        !flags?.mechWeapon ||
        kind !== "autosave" ||
        command.commandId !== txId
      )
        throw new Error("invalid anchor transaction");
    }
  }
  let next = dispatch(journal, intent.commands ?? []);
  if (kind === "transfer") {
    if (!current || current.active === shard || descent.txId !== txId)
      throw new Error("invalid transfer");
    if (!import.meta.env.DEV && pending.ticket.startsWith(expansion))
      throw new Error("development transfer requires restart");
    if (
      import.meta.env.DEV &&
      pending.ticket.startsWith(expansion) &&
      descent.route.targetForm.era === "past" &&
      current.relics.capacity === 1 &&
      current.relics.slots[0] &&
      current.events.some((e) => e.kind === "past.knowledge_discovered")
    )
      next = expandSlots(next, `socket:${txId}`, 2);
    next = commitDescent(next, descent, device(), resumesPast);
  }
  return next;
}

export function publication(
  scope: string,
  current: Manifest | null,
  pending: Pending,
  next: Journal,
) {
  const { intent, pointer } = pending;
  const { shard } = intent;
  const rev = intent.expectedRev + 1;
  const shards = current?.shards ?? {
    adventure: null,
    survival: null,
    forest: null,
  };
  const { transactions, ledger } = seal(
    scope,
    current,
    intent,
    pointer.checksum,
    next.events,
  );
  return manifest(
    scope,
    rev,
    shard,
    { ...shards, [shard]: pointer },
    next,
    transactions,
    ledger,
  );
}

export type PublicationOptions = {
  flags?: ContentFlags;
  device: DeviceProgress | (() => DeviceProgress);
  codecs: Codecs;
  inspectPast?: (raw: string, form: Past) => unknown;
};

export function publicationPlan(
  { flags, device, codecs, inspectPast }: PublicationOptions,
  base: () => Base,
  payload: (current: Manifest, shard: Shard) => string,
) {
  function currentDevice() {
    return typeof device === "function" ? device() : device;
  }
  function publishedPast(current: Manifest | null, form: Past) {
    if (!current || !inspectPast || !current.shards.adventure) return null;
    const arrival = current.receipts.find(
      ({ request }) => request.route.targetForm.era === "past",
    );
    if (!sameData(arrival?.request.route.targetForm, form)) return null;
    const raw = payload(current, "adventure");
    inspectPast(raw, form);
    return raw;
  }
  return {
    ticket(intent: Intent, nonce: string) {
      return import.meta.env.DEV &&
        flags?.mechWeapon &&
        intent.kind === "transfer" &&
        intent.descent.route.targetForm.era === "past"
        ? expansion + nonce
        : nonce;
    },
    planWrite(state: Base, pending: Pending, candidate: string) {
      return plan(state, pending, currentDevice, flags, (form) => {
        if (pending.intent.shard !== "adventure") return false;
        const raw = publishedPast(state.current, form);
        return raw !== null && codecs.adventure(raw) === candidate;
      });
    },
    canResumePast(form: Past) {
      try {
        return publishedPast(base().current, form) !== null;
      } catch {
        return false;
      }
    },
  };
}

export function result(current: Manifest, txId: string, replayed: boolean) {
  return {
    status: "committed" as const,
    replayed,
    rev: current.rev,
    receipt: current.receipts.find((r) => r.request.txId === txId),
  };
}
