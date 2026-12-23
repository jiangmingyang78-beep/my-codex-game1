import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { traceHints } from "@/adapters/traceDetails";
import { newWorld } from "@/timeline/events";
import { traceSnapshot } from "@/timeline/projections/traceGraph";

test("Unavailable evidence has one non-directional hint in both languages", () => {
  const snapshot = traceSnapshot(newWorld("hints"));
  const f = snapshot.facts;
  for (const [index, fact, en, zh] of [
    [0, f.pastFlow, "does not record winter water flow", "没有冬季水流"],
    [1, f.leyline, "does not include seismoscope readings", "没有地动仪读数"],
    [2, f.deer, "does not confirm deer tracks", "无法确认鹿迹"],
    [2, f.dry, "inferred from the visit record", "根据出行时的记录推算"],
  ] as const) {
    assert.equal(fact.status, "unknown");
    for (const [lang, phrase] of [["en", en], ["zh", zh]] as const) {
      const hints = traceHints(snapshot, lang, index, fact);
      assert.equal(hints.length, 1);
      assert.ok(hints[0].includes(phrase));
    }
  }
  assert.deepEqual(traceHints(snapshot, "en", 0, f.plans),
    ["Old cellar", "Past · Look for the sluice plans."]);
  assert.equal(traceHints(snapshot, "zh", 1, f.canRepair).length, 2);
});

test("Trace text keeps DESIGN.md's 0.70 lightness gap on all panel and button surfaces", () => {
  const css = readFileSync(new URL("../src/frontend/src/adapters/traceGraphPanel.ts", import.meta.url), "utf8");
  const values = (pattern: RegExp) => [...css.matchAll(pattern)].map(m => Number(m[1]));
  const ink = values(/(?:--frost|[; ]color):oklch\((\d+)%/g);
  const backgrounds = values(/(?:--coal|background):oklch\((\d+)%/g);
  assert.ok(ink.length >= 2 && backgrounds.length >= 4);
  for (const fg of ink) for (const bg of backgrounds) assert.ok(fg - bg >= 70, `${fg}% on ${bg}%`);
});
