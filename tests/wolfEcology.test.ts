import assert from "node:assert/strict";
import { test } from "node:test";
import { futureAdapter, prepareFuture, readFuture } from "@/adapters/futureAdapter";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance } from "@/features/forestEdge/sim/state";
import { createContentFixture, createWorldContent } from "@/core/features/flags";
import { canTransitionForm } from "@/timeline/formDef";
import wolf from "@/data/forms/wolf.json";
import { commitDescent, dispatch, newWorld, restoreJournal, type Journal } from "@/timeline/events";
import { futureEcology, initialEcology } from "@/timeline/projections/futureEcology";
import { wolfEcology } from "@/timeline/projections/wolfEcology";

const world = newWorld("cedar");
const seed = initialEcology(world.worldId);
const flags = createContentFixture(world, ["wolf"])(world);
const valley = { worldId: world.worldId, presentDay: 1, zone: "valley" } as const;
const fell = { ...valley, commandId: "cut", kind: "present.fell", amount: 20 } as const;

test("wolf defaults off and the future form has no attack, damage or drops", () => {
  assert.equal(wolfEcology(createWorldContent(world)(world), seed), null);
  assert.deepEqual(wolf.combat, { attackKey: false, damage: false, drops: false });
});

test("each form change goes through transitioning", () => {
  for (const form of ["deer", "wolf"] as const) {
    assert.ok(canTransitionForm(form, "transitioning"));
    assert.ok(canTransitionForm("transitioning", form));
    assert.equal(canTransitionForm(form, form), false);
  }
  assert.equal(canTransitionForm("transitioning", "transitioning"), false);
  assert.equal(canTransitionForm("deer", "wolf"), false);
  assert.equal(canTransitionForm("wolf", "deer"), false);
});

function sample(journal: Journal) {
  const days = [1, 2, 3].map(day => futureEcology(seed, journal, day));
  const view = wolfEcology(flags, days);
  assert.ok(view);
  return view;
}

test("only felling contracts territory with the same world, seed and days", () => {
  const camp = { era: "present", kind: "survivor" } as const;
  const hero = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
  const device = { unlockedHeroes: [], metaUnlocks: [] };
  const away = commitDescent(world, { txId: "out", route: { activeForm: camp, targetForm: hero } }, device);
  const plans = dispatch(away, [{ ...valley, commandId: "plans", kind: "past.knowledge_discovered",
    knowledgeId: "sluice", visualEcho: { canal: "damaged" } }]);
  const base = commitDescent(plans, { txId: "back", route: { activeForm: hero, targetForm: camp } }, device);
  const canal = dispatch(base, [{ ...valley, commandId: "repair", kind: "present.landmark_built_or_repaired",
    landmark: "canal", visualEcho: { canal: "restored" } }]);
  const control = sample(base);
  const cut = sample(dispatch(base, [fell]));
  assert.ok(cut.territoryCover < control.territoryCover);
  assert.deepEqual(sample(canal), control);
  assert.deepEqual(sample(dispatch(canal, [fell])), cut);
});

test("settle once per present day, including same-day changes and re-entry", () => {
  const journal = dispatch(world, [fell]);
  const [one, two, three] = [1, 2, 3].map(day => futureEcology(seed, journal, day));
  const view = sample(journal);
  assert.deepEqual(wolfEcology(flags, [seed, one, two, two, three]), view);
  const local = readFuture(prepareFuture(futureAdapter.create(), journal, 3));
  advance(local, balance.dusk - local.minute, true);
  advance(local, balance.dayEnd - local.minute, true);
  assert.equal(local.day, 2);
  const raw = JSON.stringify(local);
  assert.equal(prepareFuture(raw, journal, 3), raw);
  assert.deepEqual(sample(restoreJournal(world.worldId, journal.events)), view);
  assert.throws(() => wolfEcology(flags, [one, three]));
  assert.throws(() => wolfEcology(flags, [one, initialEcology("pine")]));
});

test("bare ground retains both populations", () => {
  const journal = dispatch(world, [
    { ...fell, amount: 50 },
    { ...valley, commandId: "plant", presentDay: 2, kind: "present.replant", amount: 50 },
  ]);
  const bare = futureEcology(seed, journal, 1);
  const view = wolfEcology(flags, bare);
  assert.equal(view?.deerDensity, 2 / 24);
  assert.equal(view?.wolfDensity, 1 / 6);
  const replanted = futureEcology(bare, journal, 2);
  const rebound = wolfEcology(flags, [bare, replanted]);
  assert.equal(rebound?.deerDensity, 3 / 24);
  assert.deepEqual(wolfEcology(flags, [bare, replanted, replanted]), rebound);
});
