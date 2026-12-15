import assert from "node:assert/strict";
import { test } from "node:test";
import { checkBrowserImage, planBrowserMatrix } from "../scripts/plan-browser-matrix.mjs";

function plan(first, second, visual = ["snapshot"]) {
  return planBrowserMatrix(2, (target, shard) => {
    if (target === "visual-snapshots") return visual;
    if (!shard) return ["a", "b", "c"];
    return { "1/2": first, "2/2": second }[shard];
  });
}

test("the browser matrix keeps snapshots separate from uneven file shards", () => {
  assert.deepEqual(plan(["a", "b"], ["c"]).include, [
    { id: "production-1", target: "production", shard: "1/2", count: 2 },
    { id: "production-2", target: "production", shard: "2/2", count: 1 },
    { id: "visual-snapshots", target: "visual-snapshots", shard: "", count: 1 },
  ]);
});

test("the browser matrix rejects missing, repeated, unknown or empty selections", () => {
  assert.throws(() => plan(["a"], ["b"]), /Missing tests: c/);
  assert.throws(() => plan(["a", "b"], ["a"]), /repeated test/);
  assert.throws(() => plan(["a", "b"], ["d"]), /Unexpected/);
  assert.throws(() => plan(["a", "b", "c"], []), /Empty shard/);
  assert.throws(() => plan(["a"], ["b", "c"], []), /Empty browser suite/);
  assert.throws(() => plan(["a"], ["b", "c"], ["a"]), /overlap/);
});

test("the reference lists must not contain duplicate test IDs", () => {
  assert.throws(() => planBrowserMatrix(1, () => ["a", "a"]), /Duplicate production/);
  assert.throws(() => plan(["a"], ["b", "c"], ["v", "v"]), /Duplicate visual/);
});

test("browser planning rejects mismatched or missing Playwright image versions", () => {
  const image = "    image: mcr.microsoft.com/playwright:v1.58.2-noble";
  checkBrowserImage(image, "1.58.2");
  assert.throws(() => checkBrowserImage(image, "1.59.0"), /Align/);
  assert.throws(() => checkBrowserImage("", "1.58.2"), /Align/);
});
