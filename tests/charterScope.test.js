import assert from "node:assert/strict";
import test from "node:test";
import { validateContent } from "../scripts/lib/nested-content.mjs";

const experience = { era: "future", eraQuestion: "What remains?", crossEraEcho: "canal",
  humanTrace: "A maintained bridge" };
const ref = "landmarks/bank.json";
const child = { era: "future", experienceRef: ref };
function check(value, path = "abilities/action.json", parent = experience) {
  const directories = new Map(["forms", "landmarks", "abilities", "traceGraph"].map(k => [k, null]));
  directories.set("landmarks", [ref]);
  directories.set(path.split("/")[0], [path]);
  const tables = new Map([[ref, parent], [path, value]]);
  const result = validateContent({ directories, tables, errors: [] });
  assert.equal(tables.get(path), value);
  return result.errors.map(e => e.path + ": " + e.detail);
}

test("v1.2 C2 allows local combat wins without bypassing the main ending or core revelations", () => {
  const encounter = { kind: "encounter", winCondition: "defeatBoss" };
  for (const kind of ["encounter", "dungeonRun", "sideQuest", "challenge", "minigame", "combat"]) {
    assert.deepEqual(check({ ...child, kind, win: "kill", completion: "defeat" }), []);
  }
  for (const story of [{ ending: encounter }, { stage: encounter }, { ...encounter, revealId: "B1" },
    { ...encounter, coreReveal: true }, { ...encounter, reveal_id: "B1" },
    { core_reveal: true, nested: encounter }, { ...encounter, ending: "kill" },
    { ...encounter, type: "ending" }, { ...encounter, endingCondition: "kill" }]) {
    assert.match(check({ ...child, ...story }).join(), /C2/);
  }
});

test("v1.2 C5 and C9 can share a verified experience without changing source data", () => {
  assert.deepEqual(check([Object.freeze(child), { ...child, id: "leaf" }]), []);
  assert.deepEqual(Object.keys(child), ["era", "experienceRef"]);
  for (const experienceRef of ["missing", "abilities/action.json", ""]) {
    assert.match(check({ ...child, experienceRef }).join(), /experienceRef/);
  }
  for (const parent of [child, { ...experience, era: "present" }, [experience]]) {
    assert.match(check(child, undefined, parent).join(), /experienceRef/);
  }
  assert.match(check({ ...child, humanTrace: "" }).join(), /C9/);
  assert.match(check({ ...child, crossEraEcho: "missing" }).join(), /crossEraEcho/);
  assert.match(check(child, undefined, { ...experience, humanTrace: "" }).join(), /C9/);
  assert.match(check(child, undefined, { ...experience, eraQuestion: "" }).join(), /eraQuestion/);
});

test("v1.2 C7 distinguishes wild predation, deer controls and other designs", () => {
  const wolf = { ...child, species: "wolf", ecologyRole: "Predator", damage: 2 };
  assert.deepEqual(check(wolf), []);
  assert.deepEqual(check(wolf, "forms/predator.json"), []);
  assert.deepEqual(check({ ...wolf, era: "past", experienceRef: ref }, "forms/past.json",
    { ...experience, era: "past" }), []);
  for (const form of [{ id: "deer" }, { form: { id: "deer", ecologyRole: "Grazer" } },
    { species: "deer" }]) {
    assert.match(check({ ...child, ...form, ecologyRole: "Grazer", combat: { attackKey: true } },
      "forms/scout.json").join(), /C7: deer/);
  }
  for (const field of ["id", "type", "species", "kind", "category", "entityType"]) {
    const deer = { [field]: "deer", ecologyRole: "Grazer" };
    assert.match(check({ ...child, form: deer, combat: { damage: true } }).join(), /C7: deer/);
    assert.match(check({ ...child, ...deer, attack: true }, "forms/custom.json").join(), /C7: deer/);
  }
  assert.match(check({ ...child, type: "animalForm", entityType: "deer", ecologyRole: "Grazer",
    attack: true }).join(), /C7: deer/);
  assert.match(check({ ...child, form: "deer", inputs: ["attack"] }).join(), /C7/);
  assert.match(check({ ...child, inputs: ["attack"] }, "forms/deer.json").join(), /C7/);
  assert.match(check({ ...child, species: "wolf" }).join(), /ecologyRole/);
});

test("v1.2 C6 permits animal death and regeneration without direct punishment", () => {
  assert.deepEqual(check({ ...child, degraded: { effects: ["animalDeath", "extinction", "respawn"] } }), []);
  assert.match(check({ ...child, degraded: { effects: ["killPlayer"] } }).join(), /C6/);
});
