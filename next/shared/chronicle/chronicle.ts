import {
  type AppendResult,
  type Chronicle,
  type ChronicleDraft,
  type ChronicleEvent,
  STORAGE_PREFIX,
  type StoragePort,
  type StoredRecord,
} from "../contracts";
import { project } from "./project";
import { type AppendFailure, failure, isDraft, isWorldId, parseRecord, serializeRecord } from "./validate";

const MAX_WRITES = 4;

export const chronicleKey = (worldId: string): string => `${STORAGE_PREFIX}chronicle:${worldId}`;

type Stored =
  | { ok: true; events: ChronicleEvent[]; rev: number | null }
  | { ok: false; reason: "corrupt" | "unavailable"; detail: string; raw: string | null };

async function readStored(storage: StoragePort, worldId: string): Promise<Stored> {
  let record: StoredRecord | null;
  try {
    record = await storage.read(chronicleKey(worldId));
  } catch (error) {
    return { ok: false, reason: "unavailable", detail: String(error), raw: null };
  }
  if (record === null) return { ok: true, events: [], rev: null };
  const parsed = parseRecord(worldId, record.text);
  if (!parsed.ok) return { ok: false, reason: "corrupt", detail: parsed.detail, raw: record.text };
  return { ok: true, events: parsed.events, rev: record.rev };
}

/** Equality of JSON-like values in which property order does not count. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      (name) =>
        Object.hasOwn(b, name) && same((a as Record<string, unknown>)[name], (b as Record<string, unknown>)[name]),
    )
  );
}

/** The drafts not yet stored, numbered to follow `events`. */
function newEvents(
  worldId: string,
  events: readonly ChronicleEvent[],
  drafts: readonly ChronicleDraft[],
): { ok: true; added: ChronicleEvent[] } | AppendFailure {
  const known = new Map<string, ChronicleDraft>(events.map((event) => [event.key, event]));
  const added: ChronicleEvent[] = [];
  for (const draft of drafts) {
    const existing = known.get(draft.key);
    if (existing) {
      if (existing.at !== draft.at || !same(existing.body, draft.body)) {
        return failure("key_conflict", `key ${draft.key} already records something else`);
      }
      continue;
    }
    const event: ChronicleEvent = { ...draft, v: 1, seq: events.length + added.length, worldId };
    known.set(draft.key, event);
    added.push(event);
  }
  return { ok: true, added };
}

export function createChronicle(storage: StoragePort): Chronicle {
  return {
    async load(worldId) {
      if (!isWorldId(worldId)) {
        return { ok: false, reason: "invalid", detail: "malformed world id", raw: null };
      }
      const stored = await readStored(storage, worldId);
      if (!stored.ok) return stored;
      return { ok: true, events: stored.events, facts: project(stored.events) };
    },

    async append(worldId, drafts): Promise<AppendResult> {
      if (!isWorldId(worldId)) return failure("invalid", "malformed world id");
      // Copied before the first await, and the copy is checked as well as the
      // caller's objects: a getter could otherwise pass validation with one
      // value and serialize another, invalid one into storage.
      let batch: ChronicleDraft[] = [];
      let bad = Array.isArray(drafts) ? drafts.findIndex((draft) => !isDraft(draft)) : 0;
      if (bad < 0) {
        try {
          batch = JSON.parse(JSON.stringify(drafts));
          bad = batch.findIndex((draft) => !isDraft(draft));
        } catch {
          batch = [];
          bad = 0;
        }
      }

      for (let attempt = 1; attempt <= MAX_WRITES; attempt++) {
        const stored = await readStored(storage, worldId);
        if (!stored.ok) return failure(stored.reason, stored.detail);
        if (bad >= 0) return failure("invalid", `draft ${bad} is invalid`);
        const next = newEvents(worldId, stored.events, batch);
        if (!next.ok) return next;
        if (next.added.length === 0) return { ok: true, added: 0 };

        const text = serializeRecord(worldId, [...stored.events, ...next.added]);
        try {
          const outcome = await storage.write(chronicleKey(worldId), text, stored.rev);
          if (outcome === "ok") return { ok: true, added: next.added.length };
        } catch (error) {
          return failure("unavailable", String(error));
        }
      }
      return failure("stale", `another writer won ${MAX_WRITES} times in a row`);
    },
  };
}
