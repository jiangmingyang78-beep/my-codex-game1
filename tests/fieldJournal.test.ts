import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFieldJournal } from "@/game/session/fieldJournal";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

const sys = getTestSystems();

test("The field inventory groups known owned items and omits empty entries", () => {
  const run = createTestRun({ systems: sys, inventory: { berry: 2, wood: 3, resin_torch: 0 } });
  const { inventory } = buildFieldJournal(run, sys, []);
  assert.deepEqual(inventory.map(group => group.name), ["Supplies", "Materials"]);
  assert.equal(inventory[0].items[0].count, 2);
  assert.equal(inventory[1].items[0].id, "wood");
});

test("Terrain guidance and progress refer to the current validated world and rules", () => {
  const run = createTestRun({ systems: sys, regionId: "frozen_brook", campLevel: 2 });
  const journal = buildFieldJournal(run, sys, []);
  assert.match(journal.location.hazard, /momentum/);
  assert.equal(journal.progress.milestones[0].done, true);
  assert.equal(journal.progress.milestones[1].done, false);
});

test("Only collected, known camp notes become readable", () => {
  const run = createTestRun({ systems: sys });
  const { notes } = buildFieldJournal(run, sys, ["first_ember_seal", "not-a-note"]);
  assert.deepEqual(notes.map(n => n.id), ["first_ember_seal"]);
});
