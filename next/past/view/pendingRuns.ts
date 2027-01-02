import type { ChronicleDraft } from "../../shared/contracts";

/**
 * Run drafts not yet appended (card 1.5). Kept in page memory only:
 * the owner accepted on 2027-01-02 that refreshing before a successful
 * append loses the unsaved draft. A draft is never dropped while the
 * page lives: it leaves the queue only after its batch appends.
 *
 * On first enqueue the view adds a one-time random suffix to the sim's
 * key. The sim key (`past:run:<run>:<seed>`) repeats across tabs and
 * replays, and two different runs under one key would be a permanent
 * `key_conflict`. The suffixed key is stored with the draft, so
 * retries of the same draft stay idempotent.
 */
export class PendingRuns {
  private queue: ChronicleDraft[] = [];
  private readonly seen = new Set<string>();
  private flushing = false;

  constructor(private readonly makeSuffix: () => string) {}

  get length(): number {
    return this.queue.length;
  }

  get drafts(): readonly ChronicleDraft[] {
    return this.queue;
  }

  /** Keep a run draft. Returns false if this draft was already kept. */
  enqueue(draft: ChronicleDraft): boolean {
    if (this.seen.has(draft.key)) return false;
    this.seen.add(draft.key);
    this.queue.push({ ...draft, key: `${draft.key}:${this.makeSuffix()}` });
    return true;
  }

  /**
   * Append kept drafts in batches. Each batch is a snapshot: drafts
   * enqueued while an append is in flight are not part of it, stay
   * queued when it succeeds, and are flushed by the next round of the
   * loop. On failure the whole remaining queue stays kept.
   * `afterAppend` runs before a successful batch leaves the queue, so
   * callers can refresh their view of the record first.
   */
  async flush(
    appendBatch: (batch: readonly ChronicleDraft[]) => Promise<boolean>,
    afterAppend?: () => Promise<void>,
  ): Promise<void> {
    if (this.flushing) return;
    this.flushing = true;
    try {
      while (this.queue.length > 0) {
        const batch = [...this.queue];
        const appended = await appendBatch(batch);
        if (!appended) return;
        await afterAppend?.();
        const done = new Set(batch.map((draft) => draft.key));
        this.queue = this.queue.filter((draft) => !done.has(draft.key));
      }
    } finally {
      this.flushing = false;
    }
  }
}
