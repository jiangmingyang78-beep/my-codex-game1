import assert from "node:assert/strict";
import { test } from "node:test";
import { createContentFixture, createWorldContent } from "@/core/features/flags";
import bird from "@/data/forms/bird.json";
import { commitDescent, dispatch, newWorld, type Journal } from "@/timeline/events";
import { birdEcology, birdForm } from "@/timeline/projections/birdEcology";
import { futureEcology, initialEcology } from "@/timeline/projections/futureEcology";
import { lintContent } from "../scripts/lib/content-policy.mjs";

const world = newWorld("cedar");
const seed = initialEcology(world.worldId);
const flags = createContentFixture(world, ["bird"])(world);
const valley = { worldId: world.worldId, presentDay: 1, zone: "valley" } as const;
const fell = { ...valley, commandId: "cut", kind: "present.fell", amount: 20 } as const;

function sample(journal: Journal, day = 1) {
  const view = birdEcology(flags, futureEcology(seed, journal, day));
  assert.ok(view);
  return view;
}

test("bird defaults off and has no attack, damage or drops in the air", () => {
  assert.equal(birdEcology(createWorldContent(world)(world), seed), null);
  assert.equal(birdForm.id, "bird");
  assert.equal(birdForm.physicsLayer, "air");
  assert.deepEqual(bird.combat, { attackKey: false, damage: false, drops: false });
  assert.deepEqual(new Set(birdForm.observableVars), new Set(Object.keys(sample(world))));
});

test("felling changes canopy and migration independently of canal repair", () => {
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
  assert.ok(cut.canopyContinuity < control.canopyContinuity);
  assert.notDeepEqual(cut.migrationPath, control.migrationPath);
  assert.deepEqual(sample(canal), control);
  assert.deepEqual(sample(dispatch(canal, [fell])), cut);
});

test("bare ground retains human landmarks and regrowth restores the route", () => {
  const bare = dispatch(world, [{ ...fell, amount: 50 }]);
  assert.deepEqual(sample(bare).visibleLandmarks, ["lighthouse", "stoneRing"]);
  assert.deepEqual(sample(bare).migrationPath, ["ridge", "valley"]);
  assert.deepEqual(sample(bare, 51), sample(world));
});

test("repeated observation leaves the snapshot unchanged", () => {
  const snapshot = futureEcology(seed, dispatch(world, [fell]), 1);
  const original = structuredClone(snapshot);
  const view = birdEcology(flags, snapshot);
  assert.deepEqual(birdEcology(flags, snapshot), view);
  assert.deepEqual(snapshot, original);
});

test("C4 reviews changed bird traces in both languages", () => {
  const value = structuredClone(bird);
  value.traces.past.en = "Bad choice";
  value.traces.future.zh = "你应该";
  const files = new Map([["forms/bird.json", { schema: "PASS", value }]]);
  assert.deepEqual(lintContent(files, () => bird).warnings.map(({ path }) => path),
    ["forms/bird.json.traces.past.en", "forms/bird.json.traces.future.zh"]);
  assert.deepEqual(lintContent(files, () => value).warnings, []);
});
