import { loadMeta } from "@/core/meta";
import { type MetaRunUpdate, metaRunCheckpoint } from "@/core/metaRunProgress";
import {
  type MetaLock,
  type MetaUpdate,
  applyMetaUpdate,
  commitMetaUpdate,
} from "@/core/metaStorage";
import { type StorageLike, getBrowserStorage } from "@/core/storage";
import type { RunState } from "@/core/types";
import { META_STORAGE_KEY } from "@/shared/metaUnlocks.js";
import type { EternalRecord } from "@/systems/eternal/eternalWorld";

export function browserMetaLock(): MetaLock | undefined {
  const locks = globalThis.navigator?.locks;
  if (!locks) return;
  return async (work) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      return await locks.request(
        META_STORAGE_KEY,
        { signal: controller.signal },
        work,
      );
    } finally {
      clearTimeout(timer);
    }
  };
}

export class RunMetaSession {
  readonly meta;
  record?: EternalRecord;
  recordUnsaved = false;
  private readonly storage: StorageLike | null;
  private pending?: MetaUpdate;
  private inFlight?: { update: MetaUpdate; promise: Promise<boolean> };
  private latest?: Promise<boolean>;

  constructor(
    storage: StorageLike | null,
    private readonly lock: MetaLock | undefined,
  ) {
    this.storage = storage ?? getBrowserStorage({ requireWritable: false });
    this.meta = loadMeta(this.storage);
  }

  resume(run: Readonly<RunState>) {
    const progress = metaRunCheckpoint(run);
    if (progress) this.submit({ runId: run.runId, progress });
  }

  submit(run?: MetaRunUpdate, score?: MetaUpdate["score"]) {
    const update = { run, score };
    const effects = applyMetaUpdate(this.meta, update);
    if (effects.score) this.record = effects.score.record;
    if (run || score) {
      this.pending = {
        run: run ?? this.pending?.run,
        score: score ?? this.pending?.score,
      };
      this.latest = this.flush();
    }
    return effects;
  }

  get unsaved() {
    return this.pending !== undefined;
  }

  get result() {
    return this.latest;
  }

  async flush(): Promise<boolean> {
    const update = this.pending;
    if (!update) return true;
    const ongoing = this.inFlight;
    if (ongoing) {
      const ok = await ongoing.promise;
      return this.pending && (ok || ongoing.update !== update)
        ? this.flush()
        : ok;
    }
    const work = this.commit(update);
    this.inFlight = { update, promise: work };
    const ok = await work;
    this.inFlight = undefined;
    return ok;
  }

  private async commit(update: MetaUpdate) {
    const result = await commitMetaUpdate(
      this.storage ?? getBrowserStorage({ requireWritable: false }),
      this.lock ?? browserMetaLock(),
      update,
    );
    if (!result.ok) {
      if (result.effects?.score) this.record = result.effects.score.record;
      if (update.score) this.recordUnsaved = this.record?.newRecord ?? false;
      return false;
    }
    if (result.effects.score) {
      this.record = result.effects.score.record;
      this.recordUnsaved = false;
    }
    if (this.pending === update) this.pending = undefined;
    Object.assign(this.meta, result.meta);
    if (this.pending) applyMetaUpdate(this.meta, this.pending);
    return true;
  }
}
