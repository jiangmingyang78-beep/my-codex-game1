import assert from "node:assert/strict";
import test from "node:test";
import { eastHabitat, futureAdapter, prepareFuture, readFuture } from "@/adapters/futureAdapter";
import { bellBasis, listen, sameBasis } from "@/adapters/woodBell";
import { createContentFixture } from "@/core/features/flags";
import { herdRoute } from "@/features/forestEdge/sim/deer";
import { commitDescent, dispatch, newWorld } from "@/timeline/events";

const home = { era: "present", kind: "survivor" };
const past = { era: "past", kind: "hero", heroId: "lin_tinder" };
const device = { unlockedHeroes: [], metaUnlocks: [] };
const base = newWorld("bell");
const flags = createContentFixture(base, ["mechWeapon"])(base);
const common = { worldId: base.worldId, zone: "valley", presentDay: 1 };
const away = commitDescent(base, { txId: "go", route: { activeForm: home, targetForm: past } }, device);
const found = dispatch(away, [{ ...common, commandId: "plans", kind: "past.knowledge_discovered",
  knowledgeId: "sluice", visualEcho: { canal: "damaged" } }]);
const initial = commitDescent(found, { txId: "back", route: { activeForm: past, targetForm: home } }, device);
const fell = (world, commandId) => dispatch(world, [{ ...common, commandId, kind: "present.fell", amount: 1 }]);
const cut = fell(initial, "first");

function preview(journal, presentDay, cover, openings) {
  const raw = futureAdapter.create();
  const basis = bellBasis({ presentDay, current: { cursor: journal.events.length, shards: { forest: {} } },
    readForest: () => raw });
  assert.equal(eastHabitat(journal, presentDay).zones.valley.cover, cover);
  const sites = listen(flags, journal, basis.day, basis.forest);
  assert.deepEqual(sites.map(s => s.open), openings);
  for (const site of sites) {
    const next = dispatch(journal, [{ ...common, presentDay, commandId: "plant", kind: "present.replant",
      zone: site.zone, amount: 1 }]);
    assert.deepEqual(site.path, herdRoute(readFuture(prepareFuture(raw, next, presentDay))));
  }
  return basis;
}

test("bell starts with two closed gaps and binds the projected forest", () => {
  const shown = preview(initial, 1, 100, [false, false]);
  assert.ok(sameBasis(shown, { ...shown }));
  assert.ok(!sameBasis(shown, { ...shown, forest: undefined }));
});

test("only valley replant closes the gap at cover 99", () => {
  preview(cut, 1, 99, [false, true]);
});

test("regrowth invalidates the preview without advancing the cursor", () => {
  const shown = preview(cut, 1, 99, [false, true]);
  const tomorrow = preview(cut, 2, 100, [false, false]);
  assert.equal(shown.cursor, tomorrow.cursor);
  assert.ok(!sameBasis(shown, tomorrow));
});

test("another felling invalidates the preview on the same day", () => {
  const shown = preview(cut, 1, 99, [false, true]);
  const later = preview(fell(cut, "second"), 1, 98, [true, true]);
  assert.equal(shown.day, later.day);
  assert.ok(!sameBasis(shown, later));
});
