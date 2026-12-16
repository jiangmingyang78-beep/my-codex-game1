import { moveHero } from "@/systems/movement";
import { evaluateRegionModifiers } from "@/systems/world/regionModifiers";
import { TILE } from "@/systems/world/worldTypes";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyRunEventsToMeta,
  emptyMeta,
  loadMeta,
  saveMeta,
} from "@/core/meta";
import type { GameEvent } from "@/core/types";
import { buildFieldJournal } from "@/game/session/fieldJournal";
import { collectGroundLoot } from "@/systems/combat/loot";
import {
  createMemoryStorage,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

const sys = getTestSystems();

test("The field inventory groups known owned items and omits empty entries", () => {
  const run = createTestRun({
    systems: sys,
    inventory: { berry: 2, wood: 3, resin_torch: 0 },
  });
  const { inventory } = buildFieldJournal(run, sys, []);
  assert.deepEqual(
    inventory.map((group) => group.name),
    ["Supplies", "Materials"],
  );
  assert.equal(inventory[0].items[0].count, 2);
  assert.equal(inventory[0].items[0].maxStack, 30);
  assert.equal(inventory[1].items[0].maxStack, 99);
  assert.equal(inventory[1].items[0].id, "wood");
});

test("Terrain guidance and progress refer to the current validated world and rules", () => {
  const run = createTestRun({
    systems: sys,
    regionId: "frozen_brook",
    campLevel: 2,
  });
  const journal = buildFieldJournal(run, sys, []);
  assert.match(journal.location.hazard, /Use snow or paths to avoid sliding/);
  assert.equal(journal.progress.milestones[0].done, true);
  assert.equal(journal.progress.milestones[1].done, false);
});

test("Only collected, known camp notes become readable", () => {
  const run = createTestRun({ systems: sys });
  const { notes } = buildFieldJournal(run, sys, [
    "first_ember_seal",
    "not-a-note",
  ]);
  assert.deepEqual(
    notes.map((n) => n.id),
    ["first_ember_seal"],
  );
});

test("At Frozen Brook, releasing movement only coasts on actual ice", () => {
  const { tileSize, tiles, widthTiles } = sys.world;
  const locations = [
    { x: 60, y: 59, tile: TILE.ice, coasts: true },
    { x: 60, y: 54, tile: TILE.path, coasts: false },
    { x: 54, y: 59, tile: TILE.snow, coasts: false },
  ];
  for (const { x, y, tile, coasts } of locations) {
    assert.equal(tiles[y * widthTiles + x], tile);
    const run = createTestRun({
      systems: sys,
      regionId: "frozen_brook",
      hero: { x: (x + 0.5) * tileSize, y: (y + 0.5) * tileSize },
    });
    moveHero(run, sys, { moveX: 1, moveY: 0 }, 0.05);
    const afterInput = run.hero.x;
    assert.ok(afterInput > (x + 0.5) * tileSize);
    assert.equal(Math.floor(afterInput / tileSize), x);
    moveHero(run, sys, { moveX: 0, moveY: 0 }, 0.05);
    assert.equal(run.hero.x > afterInput, coasts);
    if (!coasts) assert.equal(run.hero.x, afterInput);
  }
});

test("A recovered Ember Seal unlocks a camp note that the next run can read", () => {
  const run = createTestRun({ systems: sys });
  const meta = emptyMeta();
  const save = createMemoryStorage();
  const pickupId = "old_mill_ember_seal";
  assert.equal(buildFieldJournal(run, sys, meta.notes).notes.length, 0);
  run.groundLoot[pickupId] = {
    id: pickupId,
    pickupId,
    itemId: "ember_seal",
    count: 1,
    x: run.hero.x,
    y: run.hero.y,
    refusedNotified: false,
  };
  const events: GameEvent[] = [];
  collectGroundLoot(run, sys, events);
  assert.deepEqual(applyRunEventsToMeta(meta, run, events).unlockedNotes, [
    "first_ember_seal",
  ]);
  assert.ok(saveMeta(save, meta));

  const nextRun = createTestRun({ systems: sys, runId: "next-run" });
  assert.equal(nextRun.seals.length, 0);
  assert.deepEqual(
    buildFieldJournal(nextRun, sys, loadMeta(save).notes).notes.map(
      (note) => note.id,
    ),
    ["first_ember_seal"],
  );
});

test("The Outpost journal follows its own lit mirror lamps and completion", () => {
  const run = createTestRun({ systems: sys, regionId: "blackened_outpost" });
  const title = () => buildFieldJournal(run, sys, []).location.hazard;
  run.changesByObjectId.other_region_lamp = { lit: true };
  assert.equal(
    title(),
    "0 of 3 mirror lamps lit. Light the remaining lamps to see farther.",
  );
  assert.equal(evaluateRegionModifiers(run, sys).lightRadiusMult, 0.7);
  run.changesByObjectId.blackened_outpost_lamp_1 = { lit: true };
  run.changesByObjectId.blackened_outpost_lamp_2 = { lit: true };
  assert.equal(
    title(),
    "2 of 3 mirror lamps lit. Light the remaining lamp to see farther.",
  );
  run.changesByObjectId.blackened_outpost_lamp_3 = { lit: true };
  assert.equal(evaluateRegionModifiers(run, sys).lightRadiusMult, 1.15);
  assert.equal(
    title(),
    "3 of 3 mirror lamps lit. Your light reaches farther here.",
  );
});
