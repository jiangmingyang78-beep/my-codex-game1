import assert from "node:assert/strict";
import test from "node:test";
import { bundleMilestones as milestones } from "@/core/bundleMilestoneSystem";

test("one-click flexible donation spends only the required number of item types", () => {
  const stock = { wood: 8, stone: 6, berry: 4, herb: 2, pineNeedles: 3, wheat: 4 };
  const before = milestones.read();
  assert.equal(milestones.needs(before, "wood")[0].count, 8);
  const result = milestones.donate(before, stock, "forest-goods");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.added, ["wood", "stone", "berry", "herb"]);
  assert.equal(result.stock.pineNeedles, 3);
  assert.equal(result.stock.wheat, 4);
  assert.equal(result.stock.bread, 2);
  assert.equal(result.finished, true);
  assert.equal(result.unlocked, false);
  assert.equal(milestones.needs(result.progress, "pineNeedles").length, 0);
  assert.ok(milestones.planRequirement(result.progress, "grainMill"));
  assert.equal(stock.wood, 8);
  assert.equal(milestones.donate(result.progress, stock, "forest-goods").ok, false);
});

test("selected donations persist and last completion unlocks the group exactly once", () => {
  const progress = milestones.read({
    completed: ["forest-goods"],
    submitted: { "field-kit": ["egg", "egg", "invalid"] },
  });
  assert.deepEqual(progress.submitted["field-kit"], ["egg"]);
  assert.equal(milestones.available(progress, milestones.groups[1]), false);
  const receipt = milestones.donate(progress, { wool: 2 }, "field-kit", "wool");
  assert.equal(receipt.ok, true);
  if (!receipt.ok) return;
  assert.equal(receipt.stock.wool, 0);
  assert.equal(receipt.stock.wood, 6);
  assert.equal(receipt.unlocked, true);
  const restored = milestones.read(JSON.parse(JSON.stringify(receipt.progress)));
  assert.equal(milestones.planRequirement(restored, "grainMill"), undefined);
  assert.equal(milestones.perks(restored).move, 1.08);
  assert.equal(milestones.available(restored, milestones.groups[1]), true);
  assert.equal(milestones.donate(restored, { seed: 6 }, "field-kit").ok, false);
});

test("missing ingredients and full reward storage leave source inventory and progress unchanged", () => {
  const progress = milestones.read({ submitted: { "field-kit": ["egg"] } });
  const stock = { wool: 2 };
  assert.deepEqual(milestones.donate(progress, stock, "field-kit", "seed"), {
    ok: false, reason: "materials",
  });
  assert.deepEqual(milestones.donate(progress, stock, "field-kit", "wool", () => false), {
    ok: false, reason: "capacity",
  });
  assert.deepEqual(stock, { wool: 2 });
  assert.deepEqual(progress.submitted["field-kit"], ["egg"]);
  assert.deepEqual(milestones.donate(progress, { iron: 10 }, "deep-veins"), {
    ok: false, reason: "unavailable",
  });
});
