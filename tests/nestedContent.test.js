import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import bankData from "@/data/traceGraph/bank.json";
import campData from "@/data/traceGraph/camp.json";
import cellarData from "@/data/traceGraph/cellar.json";
import {
  checkedTables, readDataDirectory, validateContent,
} from "../scripts/lib/nested-content.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "emberwood-content-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function write(path, value) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
  }
  return { root, write };
}

const row = {
  id: "shared", era: "future", humanTrace: "A maintained path",
  eraQuestion: "这些选择留下了怎样的世界？", crossEraEcho: "canal",
};

test("Game data requires trace nodes and bilingual fields consumed by the camp panel", t => {
  const { root, write } = fixture(t);
  const check = () => checkedTables(root, undefined, { requireTraceGraph: true });
  const text = { en: "Channel", zh: "水渠" };
  const common = { ...row, title: text, revealId: "B3" };
  const camp = { ...common, id: "camp", era: "present", rules: campData.rules, rumor: text, repair: text, fell: text, available: text,
    mapRows: { "aq.clue.leyline_reading": 2, "aq.act.can_repair": 0, "aq.obs.repaired": 1 },
    factReveals: { "aq.clue.leyline_reading": "B1", "aq.act.can_repair": "B3", "aq.obs.repaired": "B3" } };
  write("traceGraph/camp.json", camp);
  write("traceGraph/cellar.json", { ...common, id: "cellar", era: "past", rules: cellarData.rules, revealId: "B2", plans: text,
    mapRows: { "aq.obs.blueprint": 1, "aq.obs.past_flow": 0 }, factReveals: { "aq.obs.blueprint": "B2", "aq.obs.past_flow": "B2" } });
  assert.throws(check, /traceGraph\/bank\.json/);
  write("traceGraph/bank.json", { ...common, id: "bank", rules: bankData.rules, rumor: text, visit: text, wet: text, dry: text,
    mapRows: { "aq.clue.dry_channel": 0, "aq.obs.future_east_bank": 1, "aq.obs.deer_path": 2 },
    factReveals: { "aq.clue.dry_channel": "B3", "aq.obs.future_east_bank": "B3", "aq.obs.deer_path": null } });
  assert.equal(check().size, 0);
  for (const [patch, field] of [
    [{ mapRows: {} }, "mapRows.aq.obs.repaired"],
    [{ mapRows: { ...camp.mapRows, "aq.obs.repaired": 0 } }, "mapRows.aq.obs.repaired"],
    [{ mapRows: { ...camp.mapRows, "aq.obs.repaired": 3 } }, "mapRows.aq.obs.repaired"],
    [{ factReveals: {} }, "factReveals.aq.obs.repaired"],
    [{ factReveals: { ...camp.factReveals, "aq.obs.deer_path": "B3" } }, "factReveals.aq.obs.deer_path"],
    [{ factReveals: { ...camp.factReveals, "aq.clue.leyline_reading": "B3" } }, "factReveals.aq.clue.leyline_reading"],
    [{ available: { en: "Repair" } }, "available.zh"],
    [{ id: "other" }, "id"], [{ revealId: "" }, "revealId"], [{ title: { zh: "水渠" } }, "title.en"],
    [{ repair: undefined }, "repair"], [{ fell: { en: "Felling", zh: " " } }, "fell.zh"],
  ]) {
    write("traceGraph/camp.json", { ...camp, ...patch });
    assert.throws(check, error => error.issues.some(issue => issue.path === "traceGraph/camp.json." + field));
  }
});

// Mandatory even with selective testing. These paths are intentionally
// independent of the registry and are created after module initialization.
const paths = [
  "abilities/a/b/c/d/e/shared.json",
  "forms/a/shared.json",
  "landmarks/a/b/shared.json",
  "traceGraph/a/b/c/shared.json",
];

test("F0-B discovers every registered tree and resolves later echo definitions", t => {
  const { root, write } = fixture(t);
  write("shared.json", { legacy: true });
  for (const path of [...paths].reverse()) write(path, row);
  write("forms/z/shared.json", [{ ...row, id: "second", crossEraEcho: ["grove", "canal"] }]);
  const snapshot = readDataDirectory(root);
  const result = validateContent(snapshot);
  assert.deepEqual(result.errors, []);
  assert.deepEqual([...result.status.values()], Array(4).fill("PASS"));
  assert.deepEqual([...result.files.keys()].sort(), [...paths, "forms/z/shared.json"].sort());
  assert.deepEqual(snapshot.directories.get("forms"), ["forms/a/shared.json", "forms/z/shared.json"]);
  assert.equal(result.references.length, 6);
  for (const path of paths) {
    const domain = path.split("/")[0];
    assert.equal(result.definitions.get(domain).get("shared").path, path + ".id");
    assert.equal(result.files.get(path).schema, "PASS");
    assert.strictEqual(result.files.get(path).value, snapshot.tables.get(path));
    const edge = result.references.find(e => e.from === path + ".crossEraEcho");
    assert.equal(edge.to[0].domain, "echo");
    assert.equal(edge.to[0].id, "canal");
  }
  assert.deepEqual([...checkedTables(root)], [["shared.json", { legacy: true }]]);
});

test("F0-B distinguishes absent, empty and omitted inputs", t => {
  const { root, write } = fixture(t);
  write("forms/notes.txt", "not data");
  write(paths[0], row);
  const snapshot = readDataDirectory(root);
  snapshot.tables.delete(paths[0]);
  const result = validateContent(snapshot);
  assert.equal(result.status.get("landmarks"), "NOT_INTEGRATED");
  assert.equal(result.status.get("traceGraph"), "NOT_INTEGRATED");
  assert.equal(result.status.get("forms"), "FAIL");
  assert.equal(result.status.get("abilities"), "FAIL");
  assert.deepEqual(result.errors.map(e => e.path).sort(), [paths[0], "forms"]);
  assert.throws(() => checkedTables(root), /forms: no JSON files/);
  const omitted = readDataDirectory(root);
  omitted.directories.set("abilities", []);
  assert.ok(validateContent(omitted).errors.some(e => e.path === paths[0]));
});

test("F0-B routes a deep fault in each directory through the CLI checks", t => {
  const { root, write } = fixture(t);
  write(paths[0], { ...row, era: "unknown" });
  write(paths[1], { ...row, eraQuestion: undefined });
  write(paths[2], { ...row, crossEraEcho: [] });
  write(paths[3], "{");
  assert.throws(() => checkedTables(root), error => {
    assert.deepEqual(error.issues.map(e => e.path).sort(), [
      paths[0] + ".era", paths[1] + ".eraQuestion", paths[2] + ".crossEraEcho", paths[3],
    ]);
    return true;
  });
});

test("F0-B rejects duplicate definitions across files and dangling or absent echo targets", t => {
  const { root, write } = fixture(t);
  write(paths[2], row);
  const other = "landmarks/z/shared.json";
  write(other, [{ ...row, crossEraEcho: ["canal", "shared"] }]);
  const snapshot = readDataDirectory(root);
  const result = validateContent(snapshot);
  assert.equal(result.status.get("landmarks"), "FAIL");
  assert.deepEqual(result.errors.map(e => e.path), [
    other + "[0].id", other + "[0].crossEraEcho[1]",
  ]);
  assert.ok(result.errors[0].detail.includes(paths[2] + ".id"));
  const absent = validateContent(snapshot, null);
  assert.ok(absent.errors.some(e => e.detail === "missing echo definitions"));
  assert.ok(absent.errors.some(e => e.path === paths[2] + ".crossEraEcho"));
  assert.ok(absent.references.every(e => e.to.length === 0));
});

test("Trace validation follows links across eras without treating links or actions as observations", t => {
  const { root, write } = fixture(t);
  const check = () => checkedTables(root, undefined, { requireTraceGraph: true });
  const data = { cellar: cellarData, camp: campData, bank: bankData };
  function save(rows) {
    for (const [id, value] of Object.entries(rows)) write("traceGraph/" + id + ".json", value);
  }
  save(data);
  assert.equal(check().size, 0);
  const repair = "aq.obs.repaired";
  const visit = "aq.obs.future_east_bank";
  const dry = "aq.clue.dry_channel";
  for (const [change, reason] of [
    [r => delete r.bank.rules[visit].from, "unreachable from blueprint"],
    [r => { r.bank.rules[visit].from = dry; }, "trace cycle"],
    [r => { r.camp.rules[repair].from = "missing"; }, "missing trace endpoint"],
    [r => { r.bank.rules["aq.obs.deer_path"].from = repair; }, "invalid trace link"],
    [r => { r.bank.rules[dry].evidence = "aq.act.can_repair"; }, "actionable is not evidence"],
    [r => { r.bank.rules[visit].evidence = repair; }, "invalid or missing trace source"],
    [r => delete r.camp.rules[repair].revealWhen, "invalid or missing trace source"],
    [r => delete r.cellar.rules["aq.obs.blueprint"].evidence, "invalid or missing trace source"],
    [r => { r.bank.rules["aq.obs.deer_path"].evidence = visit; }, "invalid or missing trace source"],
    [r => { r.cellar.rules.orphan = {}; }, "unused trace rule"],
    [r => delete r.camp.rules["aq.clue.leyline_reading"].hint.en, "expected a nonempty string"],
    [r => { r.bank.era = "present"; }, "expected one of future"],
  ]) {
    const rows = structuredClone(data);
    change(rows);
    save(rows);
    assert.throws(check, error => error.issues.some(issue => issue.detail === reason), reason);
  }
  save(data);
  write("traceGraph/extra.json", { ...bankData, id: "extra" });
  assert.throws(check, /unreachable trace file/);
});

test("C4 flags changed trace notes and hints for review without blocking or rescanning old copy", t => {
  const { root, write } = fixture(t);
  const file = "traceGraph/camp.json";
  const prior = structuredClone(campData);
  prior.rumor.en = "Good job.";
  const next = structuredClone(prior);
  next.available.en = "You should repair the canal.";
  next.rules["aq.clue.leyline_reading"].hint.zh = "你应该去营地。";
  write(file, next);
  const result = validateContent(readDataDirectory(root), undefined, () => prior);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings.filter(w => w.detail.startsWith("C4")).map(w => w.path).sort(), [
    file + ".available.en", file + ".rules.aq.clue.leyline_reading.hint.zh",
  ]);
});
