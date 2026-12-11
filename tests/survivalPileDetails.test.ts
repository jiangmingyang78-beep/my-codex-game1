import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalPileDetails } from "@/survival/survivalPileDetails.js";

test("ground pile inspection uses the pickup delay boundary without spending or moving items", () => {
  const pile = { items: { wood: 2, stone: 1 }, landsAt: 20 };
  const labels = { wood: "Wood", stone: "Stone" };
  assert.deepEqual(survivalPileDetails(pile, 19.99, labels), {
    title: "Ground items",
    rows: [["Wood", "2"], ["Stone", "1"], ["Pickup", "Wait for the items to land."]],
  });
  assert.deepEqual(survivalPileDetails(pile, 20, labels).rows.at(-1), [
    "Pickup",
    "Walk within 3 tiles to collect automatically.",
  ]);
  assert.deepEqual(pile, { items: { wood: 2, stone: 1 }, landsAt: 20 });
});
