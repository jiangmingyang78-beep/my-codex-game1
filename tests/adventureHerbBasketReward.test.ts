import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { describeInteractionFeedback } from "@/game/session/interactionEventFeedback";
import { consumeItem } from "@/systems/inventory";
import { interact } from "@/systems/world/interact";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("the unclaimed story reward names the whole stack and can be retried", () => {
  const sys = getTestSystems();
  const state = createTestRun({ systems: sys });
  state.inventory.herb = 19;
  const target = "suheng_basket";
  const pickup = "deep_woods_brother_herb";
  const blocked = interact(state, sys, target);
  const notice = blocked.events.find((e) => e.type === EVT.notice);
  assert.equal(notice?.payload.unlockNoteId, "note_green_spore_diary");
  const refusal = blocked.events.find((e) => e.type === EVT.pickupRefused);
  assert.ok(refusal);
  assert.equal(refusal.payload.reason, "inventory_full");
  assert.equal(
    describeInteractionFeedback(refusal, sys)?.toast?.label,
    "Make room for Snow Herb ×2, then inspect again.",
  );
  assert.equal(state.inventory.herb, 19);
  assert.ok(!state.collectedPickups.includes(pickup));
  assert.equal(consumeItem(state, sys, "herb").ok, true);
  assert.equal(state.inventory.herb, 18);
  const retried = interact(state, sys, target);
  assert.equal(
    retried.events.find((e) => e.type === EVT.itemPicked)?.payload.count,
    2,
  );
  assert.equal(state.inventory.herb, 20);
  assert.equal(state.collectedPickups.filter((id) => id === pickup).length, 1);
  const repeat = interact(state, sys, target);
  assert.deepEqual(
    repeat.events.map((e) => e.type),
    [EVT.notice],
  );
  assert.equal(state.inventory.herb, 20);
});
