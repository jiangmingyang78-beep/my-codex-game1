import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyMeta } from "@/core/meta";
import { recordEternalBest } from "@/systems/eternal/eternalWorld";

test("Eternal recognizes first result separately, including an immediate defeat", () => {
  const meta = emptyMeta();
  const first = recordEternalBest(meta, 0.75, 0);
  assert.equal(first.record.improvement, "first");
  assert.equal(first.changed, true);
  assert.equal(first.record.newRecord, true);
  assert.equal(meta.eternalBestSec, 0);
  assert.equal(meta.eternalBestKills, 0);
  assert.equal(recordEternalBest(meta, 0.9, 0).changed, false);
});

test("Eternal reports only categories that beat their previous stored best", () => {
  for (const [sec, kills, tag] of [
    [21.5, 4, "time"],
    [19.5, 5, "kills"],
    [21.5, 5, "both"],
    [20.95, 4, undefined],
    [19, 3, undefined],
  ] as const) {
    const meta = { ...emptyMeta(), eternalBestSec: 20, eternalBestKills: 4 };
    const { record, changed } = recordEternalBest(meta, sec, kills);
    assert.equal(record.improvement, tag);
    assert.equal(record.newRecord, tag !== undefined);
    assert.equal(changed, record.newRecord);
    assert.equal(meta.eternalBestSec, Math.max(20, Math.floor(sec)));
    assert.equal(meta.eternalBestKills, Math.max(4, kills));
    assert.ok(!Object.hasOwn(meta, "improvement"));
  }
});
