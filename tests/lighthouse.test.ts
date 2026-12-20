import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { createWorldContent } from "@/core/features/flags";
import { lighthouse } from "@/timeline/projections/lighthouse";

const enabled = { lighthouse: true };
const layers = ["observatory", "fireWatch"] as const;

test("the default world hides even a fully inscribed beacon", () => {
  const world = { worldId: "ridge" };
  assert.equal(lighthouse(createWorldContent(world)(world), layers), null);
});

test("each inscription survives every prefix extension, replay and reorder", () => {
  fc.assert(fc.property(fc.array(fc.constantFrom(...layers)), (history) => {
    const seen = new Set<string>();
    for (let i = 0; i <= history.length; i++) {
      const prefix = history.slice(0, i);
      if (i) seen.add(history[i - 1]);
      const view = lighthouse(enabled, prefix);
      assert.ok(view);
      assert.deepEqual(view.inscriptions, layers.filter(key => seen.has(key)));
      assert.equal(view.bothLayers !== null, seen.size === 2);
      const replay = JSON.parse(JSON.stringify(view.inscriptions));
      assert.deepEqual(lighthouse(enabled, [...replay, ...prefix]), view);
      assert.deepEqual(lighthouse(enabled, prefix.reverse()), view);
    }
  }), { seed: 314, numRuns: 100 });
});

test("both layers persist while current light dims and returns", () => {
  const steady = lighthouse(enabled, layers, 50);
  const dim = lighthouse(enabled, ["fireWatch", "observatory"], 0);
  assert.ok(steady && dim);
  assert.equal(steady.light, "steady");
  assert.equal(dim.light, "dimmed");
  assert.deepEqual(dim.marks, steady.marks);
  assert.match(dim.marks[0].en, /armillary sphere/);
  assert.match(dim.marks[1].zh, /火巡年代/);
  assert.ok(dim.bothLayers);
  assert.deepEqual(lighthouse(enabled, dim.inscriptions, 50), steady);
});
