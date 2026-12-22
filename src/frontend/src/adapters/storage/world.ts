import { saveChecksum } from "@/core/rleSaveCodec";
import type { StorageLike } from "@/core/storage";
import { newWorld } from "@/timeline/events";
import { id, immutable, sameData } from "@/timeline/records";
import { type Shard, portable } from "./codecs";
import { freezeSource } from "./freeze";
import { matches } from "./ledger";
import { type Exclusive, type Guard, browserLock, token } from "./lock";
import {
  type Intent,
  type Manifest,
  type Pending,
  namespace,
  pack,
  pointerFor,
  readManifest,
  readPending,
  readShard,
  shardName,
} from "./manifest";
import {
  type Base,
  type PublicationOptions,
  publication,
  publicationPlan,
  result,
} from "./publication";
interface Options extends PublicationOptions {
  worldId: string;
  nonce?: () => string;
  env: string;
  storage?: StorageLike;
  exclusive?: Exclusive;
  freeze?: () => () => void;
}
export function openWorld(options: Options) {
  const { worldId, codecs } = options;
  const scope = namespace(worldId, options.env);
  const storage = options.storage ?? window.localStorage;
  const key = `${scope}:manifest`;
  const log = `${scope}:pending`;
  const exclusive = options.exclusive ?? browserLock(storage, scope);
  let observed: string | null | undefined;
  let stale = false;
  let held: { ticket: string; release: () => void } | undefined;
  function changed(event: StorageEvent) {
    if (
      event.key === null ||
      (event.key === key &&
        observed !== undefined &&
        event.newValue !== observed)
    )
      stale = true;
  }
  if (typeof window !== "undefined")
    window.addEventListener("storage", changed);
  function base(): Base {
    const raw = storage.getItem(key);
    if (observed !== undefined && observed !== raw) stale = true;
    observed = raw;
    return raw === null
      ? { raw, current: null, journal: newWorld(worldId) }
      : { raw, ...readManifest(raw, key, scope, worldId, storage) };
  }
  function payload(current: Manifest, shard: Shard) {
    const pointer = current.shards[shard];
    if (!pointer) throw new Error("unvisited shard");
    return readShard(storage, scope, shard, pointer, codecs);
  }
  const planner = publicationPlan(options, base, payload);
  function check(base: Base, guard: Guard) {
    guard();
    if (stale || storage.getItem(key) !== base.raw)
      throw new Error("stale page");
  }
  function pendingFor(state: Base) {
    const raw = storage.getItem(log);
    if (raw === null) return null;
    const pending = readPending(log, raw);
    // A crash can leave the log behind after publication. It never wins over the manifest.
    if ((state.current?.rev ?? 0) > pending.intent.expectedRev) return null;
    if (
      pending.source !== saveChecksum(state.raw) ||
      pending.intent.expectedRev !== (state.current?.rev ?? 0)
    )
      throw new Error("wrong pending source");
    return pending;
  }
  function verified(state: Base, p: Pending) {
    const { shard, expectedRev } = p.intent;
    const raw = readShard(storage, scope, shard, p.pointer, codecs);
    const pointer = pointerFor(
      state.current?.shards[shard] ?? null,
      shard,
      expectedRev + 1,
      raw,
    );
    if (!sameData(pointer, p.pointer)) throw new Error("wrong candidate");
    return raw;
  }
  function clear(state: Base, p: Pending, guard: Guard) {
    check(state, guard);
    if (storage.getItem(log) !== pack(log, p))
      throw new Error("pending changed");
    storage.removeItem(log);
    if (held?.ticket === p.ticket) {
      held.release();
      held = undefined;
    }
  }
  function publish(state: Base, p: Pending, guard: Guard) {
    const candidate = verified(state, p);
    const journal = planner.planWrite(state, p, candidate);
    const next = publication(scope, state.current, p, journal);
    const raw = pack(key, next);
    readManifest(raw, key, scope, worldId, storage);
    check(state, guard);
    if (storage.getItem(log) !== pack(log, p))
      throw new Error("pending changed");
    guard();
    // This is the sole publication point. No second durable write is required.
    storage.setItem(key, raw);
    observed = raw;
    if (held?.ticket === p.ticket) {
      held.release();
      held = undefined;
    }
    return result(next, p.intent.txId, false);
  }
  function load() {
    const state = base();
    const { current, journal } = state;
    const integrity = current?.ledger ?? (current ? "legacy-unverified" : null);
    const raw = current ? payload(current, current.active) : null;
    const snapshot = { current, journal, raw, integrity };
    let pending: Pending | null;
    try {
      pending = pendingFor(state);
    } catch (error) {
      // A broken log cannot invalidate a published source, or authorize a writer.
      if (!current || storage.getItem(key) !== state.raw) throw error;
      return { ...snapshot, pending: null, blocked: true };
    }
    if (held && !pending && !stale) {
      held.release();
      held = undefined;
    }
    if (storage.getItem(key) !== state.raw) throw new Error("concurrent load");
    return { ...snapshot, pending: pending?.ticket ?? null, blocked: false };
  }
  function write(input: Intent, raw: string) {
    const intent = immutable(input);
    return exclusive((guard) => {
      const state = base();
      const { current } = state;
      const { shard, txId, kind } = intent;
      shardName(shard);
      const encode = () => codecs[shard](raw, kind === "import");
      const previous = current?.transactions.find((t) => t.txId === txId);
      if (previous && current) {
        if (!matches(previous, intent, saveChecksum(encode())))
          throw new Error("txId conflict");
        return result(current, txId, true);
      }
      check(state, guard);
      if (held || pendingFor(state)) throw new Error("world pending");
      if (intent.expectedRev !== (current?.rev ?? 0))
        throw new Error("stale revision");
      if (current) payload(current, current.active);
      const release = (options.freeze ?? freezeSource)();
      let keep = false;
      try {
        const candidate = encode();
        const pointer = pointerFor(
          current?.shards[shard] ?? null,
          shard,
          intent.expectedRev + 1,
          candidate,
        );
        const p = {
          intent,
          pointer,
          ticket: planner.ticket(intent, (options.nonce ?? token)()),
          source: saveChecksum(state.raw),
        };
        const record = pack(log, p);
        readPending(log, record);
        planner.planWrite(state, p, candidate);
        check(state, guard);
        storage.setItem(`${scope}:${shard}:${pointer.slot}`, candidate);
        verified(state, p);
        check(state, guard);
        storage.setItem(log, record);
        try {
          if (storage.getItem(log) !== record)
            throw new Error("pending not persisted");
          if (kind !== "transfer") return publish(state, p, guard);
          verified(state, p);
          check(state, guard);
          held = { ticket: p.ticket, release };
          keep = true;
          return {
            status: "staged" as const,
            txId,
            ticket: p.ticket,
            expectedRev: intent.expectedRev,
          };
        } catch (error) {
          if (storage.getItem(key) === state.raw) clear(state, p, guard);
          throw error;
        }
      } finally {
        if (!keep) release();
      }
    });
  }
  function abort(ticket: string) {
    return exclusive((guard) => {
      const state = base();
      const p = pendingFor(state);
      if (!p || p.ticket !== ticket) throw new Error("wrong recovery ticket");
      if (state.current) payload(state.current, state.current.active);
      clear(state, p, guard);
      return load();
    });
  }
  function target(txId: string, ticket: string, expectedRev: number) {
    id(txId);
    const state = base();
    const current = state.current;
    if (current?.receipts.some((r) => r.request.txId === txId))
      return result(current, txId, true);
    const p = pendingFor(state);
    if (
      !p ||
      p.ticket !== ticket ||
      p.intent.kind !== "transfer" ||
      p.intent.txId !== txId ||
      p.intent.expectedRev !== expectedRev
    )
      throw new Error("wrong transfer");
    const raw = verified(state, p);
    if (!sameData(pendingFor(state), p) || storage.getItem(key) !== state.raw)
      throw new Error("stale preview");
    planner.planWrite(state, p, raw);
    return {
      status: "preview" as const,
      shard: p.intent.shard,
      form: p.intent.descent.route.targetForm,
      raw,
      confirm(firstFrame: boolean) {
        if (firstFrame !== true) return abort(ticket);
        return exclusive((guard) => {
          const fresh = base();
          if (fresh.current?.receipts.some((r) => r.request.txId === txId))
            return result(fresh.current, txId, true);
          check(fresh, guard);
          if (fresh.raw !== state.raw || !sameData(pendingFor(fresh), p))
            throw new Error("stale preview");
          try {
            return publish(fresh, p, guard);
          } catch (error) {
            if (storage.getItem(key) === fresh.raw) clear(fresh, p, guard);
            throw error;
          }
        });
      },
    };
  }
  return {
    load,
    write,
    target,
    abort,
    canResumePast: planner.canResumePast,
    exportShard(shard: Shard) {
      shardName(shard);
      const { current } = base();
      if (!current) throw new Error("missing world");
      return portable(shard, payload(current, shard));
    },
    dispose() {
      stale = true;
      if (typeof window !== "undefined")
        window.removeEventListener("storage", changed);
    },
  };
}
