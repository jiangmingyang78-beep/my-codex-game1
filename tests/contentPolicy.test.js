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
  accepts({ ...future, type: "bird", ecologyRole: "Scout", inputs: ["attack"] });
  rejects("C7", { ...future, kind: "form", species: "deer", ecologyRole: "Grazer", inputs: ["attack"] });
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

test("G1-A C4 warns only on new or changed wolf trace translations", () => {
  const path = "forms/wolf.json";
  const wolf = { ...future, traces: {
    past: { en: "Good job", zh: "做得好" },
    future: { en: "Bad choice", zh: "你应该" },
  }, notes: { en: "Good job" } };
  function warnings(prior) {
    const result = inspect(wolf, prior, path);
    assert.deepEqual(result.errors, []);
    return result.warnings.filter(x => x.detail.startsWith("C4")).map(x => x.path);
  }
  assert.deepEqual(warnings(), ["past.en", "past.zh", "future.en", "future.zh"]
    .map(key => path + ".traces." + key));
  assert.deepEqual(warnings({ traces: { ...wolf.traces, future: { en: "Bad choice", zh: "鹿蹄印" } } }),
    [path + ".traces.future.zh"]);
  assert.deepEqual(warnings(wolf), []);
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

// Require the exact failing field, so an unrelated error cannot satisfy a regression.
function onlyIssue(payload, rule, suffix, path = file) {
  const result = inspect(payload, undefined, path);
  assert.equal(result.files.get(path).schema, "PASS");
  assert.equal(result.status.get(path.split("/")[0]), "FAIL");
  assert.deepEqual(result.errors.map(e => [e.detail.split(":")[0], e.path]), [[rule, path + suffix]]);
}

test("F0-C B1 checks mandatory witnesses in both predicate spellings", () => {
  const completion = witness => ({ completion: { all: ["kill", witness] } });
  for (const flags of [
    { optional: true }, { required: false }, { enabled: false }, { disabled: true },
    { value: false }, { equals: false }, { value: 0 }, { negated: true }, { op: "not" },
  ]) {
    onlyIssue(completion({ repair: { id: "bridge", ...flags } }), "C2", ".completion");
    onlyIssue(completion({ type: "repair", target: "bridge", ...flags }), "C2", ".completion");
  }
  onlyIssue(completion({ repair: { id: "bridge", not: { type: "repair" } } }), "C2", ".completion");
  onlyIssue(completion({ repair: { id: "bridge", type: "kill" } }), "C2", ".completion");
  onlyIssue(completion({ type: "repair", kind: "kill" }), "C2", ".completion");
  onlyIssue(completion({ op: "or", rules: ["learn",
    { understand: { target: "ruins", optional: true } }] }), "C2", ".completion");
  accepts(completion({ repair: { id: "bridge" } }));
  accepts(completion({ type: "repair", target: "bridge" }));
  accepts(completion({ any: [{ repair: { id: "bridge" } }, "understand"] }));
});

const canalEvent = { event: "present.landmark_built_or_repaired", landmark: "canal" };
test("F0-C B2 binds each canal event to its own landmark", () => {
  for (const cause of [canalEvent, { trigger: canalEvent }, { when: canalEvent },
    { trigger: { kind: canalEvent.event, landmark: "canal" } }]) {
    accepts({ ...cause, crossEraEcho: "canal" });
    for (const crossEraEcho of ["grove", ["canal", "grove"]])
      onlyIssue({ ...cause, crossEraEcho }, "Echo", ".crossEraEcho");
  }
  onlyIssue({ landmark: "other", trigger: canalEvent, crossEraEcho: "grove" }, "Echo", ".crossEraEcho");
  accepts({ event: "present.fell", crossEraEcho: "grove" });
  accepts({ rules: [{ when: canalEvent, echo: "canal" }, { event: "present.fell", echo: "grove" }] });
});

test("F0-C B2 reports cross-domain collisions in both discovery orders", t => {
  const root = mkdtempSync(join(tmpdir(), "emberwood-echo-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const paths = ["landmarks", "traceGraph"].map(domain => {
    mkdirSync(join(root, domain));
    return domain + "/row.json";
  });
  const repair = { ...base, when: canalEvent, crossEraEcho: "grove" };
  const fell = { ...base, event: "present.fell", crossEraEcho: "grove" };
  for (const rows of [[repair, fell], [fell, repair]]) {
    rows.forEach((row, i) => writeFileSync(join(root, paths[i]), JSON.stringify(row)));
    const result = validateContent(readDataDirectory(root));
    const collision = result.errors.filter(e => e.detail.startsWith("Echo: felling and canal repair share"));
    assert.deepEqual(collision.map(e => e.path), [paths[1] + ".crossEraEcho"]);
    assert.ok(collision[0].detail.endsWith(paths[0] + ".crossEraEcho"));
    assert.equal(result.status.get("traceGraph"), "FAIL");
  }
});

test("F0-C I1/I2 separates layout alignment from structured score writes", () => {
  accepts({ layout: { alignment: "center" }, notes: "alignment" });
  onlyIssue({ layout: { alignment: 0 } }, "C1", ".layout.alignment");
  onlyIssue({ kind: "counter", id: "alignment" }, "C1", ".id");
  for (const field of ["player.stats.karma.points", "player.stats.moralityScore",
    "player.stats.virtue.level", "player/stats/ＫＡＲＭＡ/points"])
    onlyIssue({ action: "increment", field }, "C1", ".field");
  for (const field of ["player.stats.basin.points", "player.stats.missing", "player.stats.single"])
    accepts({ action: "increment", field });
});

test("F0-C I3 limits degradation effects to the matching branch", () => {
  const decline = { state: "degraded" };
  const not = { op: "not", children: [decline] };
  for (const when of [not, { not: decline }, { ...decline, equals: false }, { degraded: false }])
    accepts({ ...future, rules: [{ when, then: "forcedFail" }] });
  accepts({ ...future, when: "degraded", then: "thinCanopy", else: { instantDeath: true } });
  onlyIssue({ ...future, when: decline, then: "forcedFail" }, "C6", ".then");
  onlyIssue({ ...future, when: not, else: "forcedFail" }, "C6", ".else");
  onlyIssue({ ...future, when: { op: "not", children: [not] }, then: "instantDeath" }, "C6", ".then");
  onlyIssue({ ...future, when: decline, then: { when: "combat", else: { instantDeath: true } } },
    "C6", ".then.else.instantDeath");
});

test("F0-C I4 separates species references from animal definitions", () => {
  accepts({ kind: "observation", species: "deer" });
  onlyIssue({ species: "wolf" }, "C7", ".ecologyRole");
  accepts({ observation: { species: "deer" }, when: { species: "wolf" } });
  onlyIssue({ animals: [{ species: "wolf" }] }, "C7", ".animals[0].ecologyRole");
  onlyIssue({ species: "deer" }, "C7", ".ecologyRole", "forms/scout.json");
  onlyIssue({ ...future, species: "deer", ecologyRole: "Dispersal", inputs: ["attack"] },
    "C7", ".inputs[0]", "forms/scout.json");
  accepts({ era: "past", type: "wolf", ecologyRole: "Predator", attackDamage: 2 });
});

test("F0-C I5 only explicit causes reserve echoes", () => {
  accepts({ id: "logging", crossEraEcho: "canal" });
  accepts({ id: "repairCanal", crossEraEcho: "grove", target: "logging" });
  onlyIssue({ action: "logging" }, "Echo", ".crossEraEcho");
  onlyIssue({ event: "present.fell" }, "Echo", ".crossEraEcho");
});
