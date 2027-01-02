import { describe, expect, it } from "vitest";
import { createChronicle } from "../../shared/chronicle/chronicle";
import { createMemoryStorage } from "../../shared/chronicle/memoryStorage";
import type { ChronicleDraft } from "../../shared/contracts";
import { PendingRuns } from "./pendingRuns";

const WORLD = "0123456789abcdef0123456789abcdef";

const runDraft = (run: number, seed: number, seconds: number): ChronicleDraft => ({
  key: `past:run:${run}:${seed}`,
  at: run,
  body: { type: "past.run_ended", heroId: "lin_tinder", seconds, felled: 0 },
});

describe("PendingRuns", () => {
  it("keeps a draft enqueued during a slow append and flushes it next", async () => {
    const chronicle = createChronicle(createMemoryStorage());
    const pending = new PendingRuns(() => "tab-a");
    pending.enqueue(runDraft(1, 1, 60));

    let releaseFirst!: () => void;
    const firstAppendHeld = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const batches: string[][] = [];
    const lengthsDuring: number[] = [];
    let appends = 0;
    const flushing = pending.flush(async (batch) => {
      appends++;
      batches.push(batch.map((draft) => draft.key));
      if (appends === 1) await firstAppendHeld;
      const result = await chronicle.append(WORLD, batch);
      lengthsDuring.push(pending.length);
      return result.ok;
    });

    // The hero falls again while the first append is still in flight.
    pending.enqueue(runDraft(2, 2, 90));
    void pending.flush(async () => true); // re-entrant call is a no-op
    expect(pending.length).toBe(2);
    releaseFirst();
    await flushing;

    // Both runs were appended, in separate batches, and the queue (the
    // "not saved yet" notice) cleared only after the second one.
    expect(batches).toEqual([["past:run:1:1:tab-a"], ["past:run:2:2:tab-a"]]);
    expect(lengthsDuring).toEqual([2, 1]);
    expect(pending.length).toBe(0);
    const loaded = await chronicle.load(WORLD);
    if (!loaded.ok) throw new Error(loaded.detail);
    expect(loaded.events.map((event) => event.key)).toEqual([
      "past:run:1:1:tab-a",
      "past:run:2:2:tab-a",
    ]);
  });

  it("gives two tabs the same run and seed different keys, both appended", async () => {
    const chronicle = createChronicle(createMemoryStorage());
    const tabA = new PendingRuns(() => "aaaa");
    const tabB = new PendingRuns(() => "bbbb");
    // Same run number and seed, different outcomes.
    tabA.enqueue(runDraft(1, 1, 60));
    tabB.enqueue(runDraft(1, 1, 125));
    expect(tabA.drafts[0].key).not.toBe(tabB.drafts[0].key);

    const append = async (batch: readonly ChronicleDraft[]) =>
      (await chronicle.append(WORLD, batch)).ok;
    await tabA.flush(append);
    await tabB.flush(append);
    expect(tabA.length).toBe(0);
    expect(tabB.length).toBe(0);

    const loaded = await chronicle.load(WORLD);
    if (!loaded.ok) throw new Error(loaded.detail);
    expect(loaded.events).toHaveLength(2);
  });

  it("keeps the suffixed key stable across a failed append and retry", async () => {
    const chronicle = createChronicle(createMemoryStorage());
    let suffixes = 0;
    const pending = new PendingRuns(() => `s${++suffixes}`);
    pending.enqueue(runDraft(1, 1, 60));
    const keptKey = pending.drafts[0].key;

    await pending.flush(async () => false);
    expect(pending.length).toBe(1);
    expect(pending.drafts[0].key).toBe(keptKey);

    await pending.flush(async (batch) => (await chronicle.append(WORLD, batch)).ok);
    expect(pending.length).toBe(0);
    expect(suffixes).toBe(1);

    // Re-appending the identical draft is idempotent.
    const again = await chronicle.append(WORLD, [{ ...runDraft(1, 1, 60), key: keptKey }]);
    expect(again).toEqual({ ok: true, added: 0 });
  });

  it("keeps the same draft only once", () => {
    const pending = new PendingRuns(() => "x");
    expect(pending.enqueue(runDraft(1, 1, 60))).toBe(true);
    expect(pending.enqueue(runDraft(1, 1, 60))).toBe(false);
    expect(pending.length).toBe(1);
  });
});
