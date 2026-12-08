import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { loadRun, saveRun } from "@/core/save";
import type { GameEvent } from "@/core/types";
import { tickSurvival } from "@/systems/survival";
import {
  createMemoryStorage,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

for (const { cap, missing, amount, armor } of [
  { cap: 6, missing: 0.3, amount: "0.3", armor: false },
  { cap: 8, missing: 0.3, amount: "0.3", armor: true },
  { cap: 6, missing: 1, amount: "1", armor: false },
  { cap: 6, missing: 0.001, amount: "less than 0.01", armor: false },
]) {
  test(`Camp rest at ${cap - missing}/${cap} saves valid Health and charges only once`, () => {
    const sys = getTestSystems();
    const { x, y } = sys.world.campfire;
    const hero = { x, y, hp: cap - missing, hunger: 80 };
    const inventory = armor ? { iron_armor: 1 } : {};
    const run = createTestRun({ hero, inventory });
    const full = createTestRun({ hero: { ...hero, hp: cap }, inventory });
    const events: GameEvent[] = [];
    for (const step of [6.5, 0.5, 7]) {
      tickSurvival(run, sys, step, events);
      tickSurvival(full, sys, step, []);
      assert.equal(run.hero.hp, step === 6.5 ? cap - missing : cap);
    }
    assert.ok(Math.abs(full.hero.hunger - run.hero.hunger - 5) < 1e-9);
    assert.deepEqual(
      events
        .filter(({ type }) => type === EVT.notice)
        .map(({ payload }) => payload.message),
      [`Campfire rest: restored ${amount} Health, spent 5 Fullness.`],
    );
    const storage = createMemoryStorage();
    assert.equal(saveRun(storage, run, sys).ok, true);
    const loaded = loadRun(storage, sys);
    assert.equal(loaded.status, "ok");
    assert.equal(loaded.snapshot?.hero.hp, cap);
  });
}
