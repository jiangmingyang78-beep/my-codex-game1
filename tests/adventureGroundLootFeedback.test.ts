import assert from "node:assert/strict";
import test from "node:test";
import { EVT, makeEvent } from "@/core/events";
import type { GameEvent } from "@/core/types";
import { describeInteractionFeedback } from "@/game/session/interactionEventFeedback";
import { collectGroundLoot } from "@/systems/combat/loot";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("A full berry stack preserves both berries and reports the item only once", () => {
  const sys = getTestSystems();
  const state = createTestRun({ systems: sys });
  state.inventory.berry = 29;
  state.groundLoot.pouch = {
    id: "pouch",
    itemId: "berry",
    x: state.hero.x,
    y: state.hero.y,
    count: 2,
    pickupId: null,
    refusedNotified: false,
  };

  const events: GameEvent[] = [];
  collectGroundLoot(state, sys, events);
  collectGroundLoot(state, sys, events);
  assert.equal(state.inventory.berry, 29);
  assert.equal(state.groundLoot.pouch.count, 2);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, EVT.pickupRefused);
  assert.deepEqual(describeInteractionFeedback(events[0], sys)?.toast, {
    kind: "warn",
    label: "Red Berries ×2 on the ground. Make room for 1 more.",
    key: "warn:ground:berry:2:1",
  });

  state.inventory.berry -= 1;
  collectGroundLoot(state, sys, events);
  collectGroundLoot(state, sys, events);
  assert.equal(state.inventory.berry, 30);
  assert.equal(state.groundLoot.pouch, undefined);
  assert.equal(events.filter((e) => e.type === EVT.itemPicked).length, 1);
});

test("World interaction refusal never claims loot was left on the ground", () => {
  const sys = getTestSystems();
  const refusal = makeEvent(EVT.pickupRefused, 0, 0, {
    reason: "inventory_full",
    itemId: "berry",
  });
  assert.deepEqual(describeInteractionFeedback(refusal, sys)?.toast, {
    kind: "warn",
    label: "Inventory full",
    key: "warn:inventory_full",
  });
});

test("Ground warnings group identical quantities, not different capacity needs", () => {
  const sys = getTestSystems();
  const toast = (count: number, shortfall: number) =>
    describeInteractionFeedback(
      makeEvent(EVT.pickupRefused, 0, 0, {
        itemId: "berry",
        reason: "inventory_full",
        groundLoot: true,
        count,
        shortfall,
      }),
      sys,
    )?.toast;
  assert.deepEqual(toast(2, 1), toast(2, 1));
  assert.equal(toast(2, 2)?.key, "warn:ground:berry:2:2");
  assert.equal(toast(5, 1)?.key, "warn:ground:berry:5:1");
});
