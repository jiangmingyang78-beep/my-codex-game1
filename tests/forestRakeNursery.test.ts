import assert from "node:assert/strict";
import { test } from "node:test";
import { interact } from "@/features/forestEdge/sim/commands";
import { legacyOptions } from "@/features/forestEdge/sim/legacy";
import { shoalActions } from "@/features/forestEdge/sim/shore";
import { freshForest } from "@/features/forestEdge/sim/state";
import { geography } from "@/features/forestEdge/sim/waterState";

test("raking one-stock nursery shows removal even when gentle gathering is unavailable", () => {
  const state = freshForest();
  state.day = 18;
  state.player = { ...geography.shore.south.bed };
  const pool = state.water.pools.south;
  pool.stock = 1;
  pool.nursery = true;
  const actions = shoalActions(state);
  const food = state.food;
  assert.ok(legacyOptions(state).some(({ id }) => id === "nursery-south"));
  assert.equal(
    actions.find(({ id }) => id === "water-pick-snails"),
    undefined,
  );
  assert.equal(
    actions.find(({ id }) => id === "water-rake-snails")?.label,
    "Rake the shoal bare · 2 food · Natural refill skips 2 submerged dawns · Removes reed nursery",
  );
  assert.ok(interact(state, "water-rake-snails"));
  assert.equal(state.food, food + 2);
  assert.equal(pool.stock, 0);
  assert.equal(pool.rested, 2);
  assert.equal(pool.nursery, false);
  assert.equal(
    legacyOptions(state).some(({ id }) => id === "nursery-south"),
    false,
  );
});
