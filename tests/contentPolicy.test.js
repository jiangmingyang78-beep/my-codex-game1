import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkedTables, readDataDirectory, validateContent } from "../scripts/lib/nested-content.mjs";
import { checkExceptions, legacyExceptions } from "../scripts/lib/content-policy.mjs";
import { comparisonRef } from "../scripts/lib/previous-content.mjs";

const base = { era: "present", eraQuestion: "Which path?", crossEraEcho: "canal" };
const future = { ...base, era: "future", humanTrace: "Footprints on the maintained towpath" };
const file = "traceGraph/deep/rules.json";

function inspect(payload, prior, path = file) {
  const directories = new Map(["forms", "landmarks", "abilities", "traceGraph"].map(k => [k, null]));
  directories.set(path.split("/")[0], [path]);
  const tables = new Map([[path, { ...base, ...payload }]]);
  return validateContent({ directories, tables, errors: [] }, undefined, () => prior);
}
function rejects(rule, payload, path) {
  const result = inspect(payload, undefined, path);
  assert.equal(result.status.get((path ?? file).split("/")[0]), "FAIL");
  assert.ok(result.errors.some(issue => issue.detail.startsWith(rule)), JSON.stringify(result.errors));
}
function accepts(payload) {
  assert.deepEqual(inspect(payload).errors, []);
}

test("F0-C C1 catches normalized fields and semantic writes without substring scanning", () => {
  for (const field of ["karma", "moralityScore", "Virtue_points", "player.evil", "goodness",
    "alignment", "sin", "hidden-moral-level", "repairScore", "生态分"]) {
    rejects("C1", { rules: [{ nested: { [field]: 0 } }] });
  }
  rejects("C1", { actions: [{ type: "increment", field: "KARMA.points" }] });
  rejects("C1", { action: "set", key: "player.stats.moralityScore" });
  rejects("C1", { stats: [{ kind: "counter", id: "virtue" }] });
  accepts({ id: "karma", basin: 2, missing: false, single: 1, waterLevel: 3, canopyCover: 1,
    repair: true, animalCount: 2, notes: "sin, karma, morality", ecologyRole: "Dispersal" });
});

test("F0-C C2 requires a witness on every completion alternative", () => {
  const defeat = { kind: "bossDead", target: "repair" };
  const repair = { type: "repair", target: "bridge" };
  for (const tree of [
    defeat, { all: ["kill", "defeat"] }, { any: [repair, defeat] },
    { op: "OR", children: [repair, { allOf: [defeat, { not: repair }] }] },
    { all: [defeat, { type: "repair", value: false }] },
    { all: [defeat, { kind: "understand", optional: true }] },
    { all: [defeat, { any: [] }] },
  ]) rejects("C2", { chapters: [{ kind: "stage", conditions: tree }] });
  rejects("C2", { ending: { requires: { anyOf: ["learn", "kill"] } } });
  rejects("C2", { ending: { kind: "defeatBoss" } });
  rejects("C2", { ending: { op: "or", children: [repair, defeat] } });
  rejects("C2", { stages: [{ any: ["repair", "kill"] }] });
  rejects("C2", { win_condition: { and: ["boss_dead"] } });
  accepts({ ending: { conditions: { all: [defeat, { any: [repair, "knowledge_discovered"] }] } } });
  accepts({ stage: { requires: { any: [{ all: [repair, defeat] }, "understand"] } } });
  accepts({ combat: { conditions: { kill: true } } });
});

test("F0-C C6 scopes lethal outcomes to degradation, including nested triggers", () => {
  rejects("C6", { ...future, onDegraded: { instant_death: true } });
  rejects("C6", { ...future, rules: [{ when: { all: [{ state: "degraded" }] },
    effects: [{ type: "forced-fail" }] }] });
  rejects("C6", { ...future, states: { degradation: { actions: ["killPlayer"] } } });
  rejects("C6", { ...future, rules: [{ trigger: { state: "degraded" }, then: "forcedFail" }] });
  accepts({ ...future, rules: [{ when: "degraded", effect: "thinCanopy" },
    { when: "combat", effect: "instantDeath" }] });
  accepts({ ...future, degraded: { forcedFail: false, canopyCover: 0.2 },
    description: "No instantDeath", other: { instantDeath: true } });
});

test("F0-C C7 checks animal definitions and future form controls, not legacy combat", () => {
  rejects("C7", { kind: "animal", ecologyRole: "  " });
  rejects("C7", { animals: [{ species: "wolf" }] });
  rejects("C7", { ...future, type: "bird", ecologyRole: "Scout", inputs: ["attack"] });
  rejects("C7", { ...future, skills: [{ damage: 1 }] }, "forms/deer.json");
  rejects("C7", { ...future, id: "wolf" }, "forms/wolf.json");
  accepts({ ...future, kind: "animal", ecologyRole: "Dispersal", canAttack: false, damage: 0 });
  accepts({ era: "past", type: "wolf", ecologyRole: "Predator", attackDamage: 2 });
});

test("F0-C C9 requires a nonblank trace for future records", () => {
  for (const humanTrace of [undefined, false, " ", [], [""]]) rejects("C9", { ...future, humanTrace });
  accepts(future);
  accepts({ ...future, humanTrace: ["Maintained canal"] });
  accepts({ era: "past" });
});

test("F0-C C4 only flags changed player copy for human review", () => {
  const prior = { ...base, label: "Good job", description: "The river" };
  const result = inspect({ ...prior, description: "You should follow the river",
    notes: "Bad choice", dialogue: [{ text: "你应该" }], title: "Clockwise" }, prior);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings.filter(x => x.detail.startsWith("C4")).map(x => x.path),
    [file + ".description", file + ".dialogue[0].text"]);
  assert.equal(result.status.get("traceGraph"), "PASS");
  const old = [{ id: "a", text: "Wise" }, { id: "b", text: "Good job" }];
  const moved = inspect({ dialogue: [...old].reverse() }, { dialogue: old });
  assert.ok(moved.warnings.every(x => x.detail === "NOT_INTEGRATED"));
  const sha = "a".repeat(40);
  assert.equal(comparisonRef({ pull_request: { base: { sha } }, before: "b".repeat(40) }), sha);
  assert.equal(comparisonRef({ before: sha }), sha);
  assert.throws(() => comparisonRef({ before: "--help" }));
});

test("F0-C CLI rejects cross-file cause collisions and reports both relative paths", t => {
  const root = mkdtempSync(join(tmpdir(), "emberwood-policy-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function write(domain, row) {
    mkdirSync(join(root, domain), { recursive: true });
    writeFileSync(join(root, domain, "row.json"), JSON.stringify([row]));
  }
  write("landmarks", { ...base, action: "repairCanal" });
  write("traceGraph", { ...base, event: "present.fell" });
  assert.throws(() => checkedTables(root), error =>
    error.issues.some(issue => issue.path === "traceGraph/row.json[0].crossEraEcho" &&
      issue.detail.includes("landmarks/row.json[0].crossEraEcho")));
  write("traceGraph", { ...base, event: "present.fell", crossEraEcho: "grove" });
  assert.equal(checkedTables(root).size, 0);
  write("traceGraph", { ...base, legacy: true, exception: true, karma: 0 });
  assert.throws(() => checkedTables(root), /C1:/);
});

test("F0-C legacy registry is empty and missing or reached expiries fail closed", () => {
  assert.deepEqual(legacyExceptions, []);
  const reached = new Set(["F0-C"]);
  const entry = { auditId: "fixture", rule: "C2" };
  assert.equal(checkExceptions([entry], reached).length, 1);
  assert.equal(checkExceptions([{ ...entry, expiresAt: "F0-C" }], reached).length, 1);
  assert.deepEqual(checkExceptions([{ ...entry, expiresAt: "F1" }], reached), []);
});
