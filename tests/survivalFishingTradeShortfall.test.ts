import assert from "node:assert/strict";
import test from "node:test";
import { planFishingExchange } from "@/survival/fishingExchange.js";
import {
  canAcceptTrade,
  tradeSlotShortfall,
} from "@/survival/tradeCapacity.js";
import { packRules } from "@/systems/survival/facilities";

const { slots, stackSize } = packRules;

test("Fishing trades measure extra packed slots after spending the find and merging rewards", () => {
  const packSlots = Array(slots).fill(null);
  const wood = (slots - 1) * stackSize;
  const reward = { copper: 1, quartz: 1 };
  for (const [watchCount, expected] of [
    [1, 1],
    [2, 2],
  ]) {
    const state = { packSlots, stock: { wood, oldPocketWatch: watchCount, copper: 0, quartz: 0 } };
    const after = { wood, oldPocketWatch: watchCount - 1, ...reward };
    const before = structuredClone(state);
    const plan = planFishingExchange(state, "oldPocketWatch", reward);
    assert.deepEqual(plan.after, after);
    assert.equal(plan.spaceNeeded, `Trade needs ${expected} more pack ${expected === 1 ? "slot" : "slots"}.`);
    assert.equal(tradeSlotShortfall(state, after), expected);
    assert.equal(canAcceptTrade(state, after), false);
    assert.deepEqual(state, before);
  }
  const stock = {
    wood: wood - stackSize,
    oldPocketWatch: 1,
    copper: stackSize - 1,
  };
  const after = { ...stock, oldPocketWatch: 0, copper: stackSize, quartz: 1 };
  assert.equal(tradeSlotShortfall({ packSlots, stock }, after), 0);
  assert.equal(canAcceptTrade({ packSlots, stock }, after), true);
});

test("An already overfull imported pack still permits a trade that adds no more slots", () => {
  const stock = { wood: slots * stackSize, oldPocketWatch: 1 };
  const state = { packSlots: [], stock };
  const after = { ...stock, oldPocketWatch: 0, copper: 2 };
  assert.equal(tradeSlotShortfall(state, after), 0);
  assert.equal(canAcceptTrade(state, after), true);
  assert.equal(tradeSlotShortfall(state, { ...after, quartz: 1 }), 1);
});
