import assert from "node:assert/strict";
import test from "node:test";
import { selectAdventurePrimary as select } from "./fixtures/adventurePrimary";

const plain = "emberwood-torch:run:v1";
const dev = "emberwood-playtest:v2:" + plain;
const next = "emberwood-playtest:v3:" + plain;
const checkpoint = (playtestGeneration?: number, savedAt = 7, runId = "run-a") =>
  JSON.stringify({ playtestGeneration, savedAt, state: { runId } });
const release = checkpoint();
const smoke = checkpoint(2);
const future = checkpoint(3);

test("Adventure fixture selects the new production or smoke primary and preserves its bytes", () => {
  assert.equal(select({}, { [plain]: release }, false), release);
  assert.equal(select({}, { [dev]: smoke }, true), smoke);
  assert.equal(select({}, { [next]: future }, true), future);
});

test("Adventure fixture ignores untouched saves in the other scope in either key order", () => {
  const both = { [plain]: release, [dev]: smoke };
  assert.equal(select({ [plain]: release }, both, true), smoke);
  assert.equal(select({ [dev]: smoke }, { [dev]: smoke, [plain]: release }, false), release);
  assert.equal(select({ [dev]: smoke }, both, false), release);
});

test("Adventure fixture accepts a newer primary alongside rotation but never a backup alone", () => {
  const before = { [dev]: smoke };
  const newer = checkpoint(2, 8);
  const rotated = { [dev + ":backup"]: smoke, ["other:" + plain]: release, "world:manifest": "opaque" };
  assert.equal(select(before, { ...rotated, [dev]: newer }, true), newer);
  assert.throws(() => select(before, { ...before, ...rotated }, true), /found 0/);
  assert.throws(() => select(before, before, true), /found 0/);
});

test("Adventure fixture rejects multiple changed primaries before choosing a scope", () => {
  assert.throws(() => select({}, { [dev]: smoke, [plain]: release }, true), /found 2/);
  assert.throws(() => select({}, { [dev]: smoke, [next]: future }, true), /found 2/);
});

test("Adventure fixture cannot fall back to another build or mismatched generation", () => {
  assert.throws(() => select({}, { [plain]: release }, true), /wrong build/);
  assert.throws(() => select({}, { [dev]: smoke }, false), /wrong build/);
  assert.throws(() => select({}, { [plain]: smoke }, false), /generation mismatch/);
  assert.throws(() => select({}, { [dev]: release }, true), /generation mismatch/);
  assert.throws(() => select({}, { [dev]: future }, true), /generation mismatch/);
});

test("Adventure fixture rejects broken, removed or stale checkpoints", () => {
  assert.throws(() => select({}, { [dev]: "{" }, true), /Invalid Adventure primary JSON/);
  assert.throws(() => select({ [dev]: smoke }, {}, true), /Missing disposable/);
  for (const raw of [checkpoint(2, 7, " "), checkpoint(2, -1), checkpoint(2, 1.5), "{}"]) {
    assert.throws(() => select({}, { [dev]: raw }, true), /run ID or revision/);
  }
  for (const rev of [6, 7]) {
    const changed = checkpoint(2, rev, "another-run");
    assert.throws(() => select({ [dev]: smoke }, { [dev]: changed }, true), /did not advance/);
  }
});
