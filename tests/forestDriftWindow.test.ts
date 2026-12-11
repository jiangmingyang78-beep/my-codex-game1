import assert from "node:assert/strict";
import { test } from "node:test";
import { bayActions, bayDawn } from "@/features/forestEdge/sim/backbay";
import { freshForest } from "@/features/forestEdge/sim/state";
import { geography } from "@/features/forestEdge/sim/waterState";

test("a Backbay deposit shows the actual daylight collection window and expires at the next dawn", () => {
  const state = freshForest();
  state.day = 7;
  state.player = { ...geography.bay.sites.main };
  state.water.pools.north.stock = 3;
  bayDawn(state);
  const night = {
    wolf: [], deer: [], guard: false, damage: 0, bit: false, biteAt: 0, pursuit: null,
  };
  const inspect = () => {
    const actions = bayActions(state);
    actions.find((entry) => entry.id === "water-read-drift")!.run();
    return actions.find((entry) => entry.id === "water-gather-drift");
  };
  for (const [day, dark, message, ready] of [
    [7, false, /Collect in daylight on Days 10–12/, false],
    [9, true, /Collect in daylight on Days 10–12/, false],
    [10, false, /Collect in daylight through Day 12/, true],
    [11, true, /Come back at dawn on Day 12/, false],
    [12, false, /Last chance: collect before dusk/, true],
    [12, true, /The drift will be gone by dawn/, false],
  ] as const) {
    state.day = day;
    state.night = dark ? night : null;
    assert.equal(Boolean(inspect()), ready);
    assert.match(state.last, message);
    assert.equal(state.water.notes["bay-main"].label, "Backbay: Fruit and snail shells lie along the waterline.");
  }
  state.day = 13;
  state.night = null;
  bayDawn(state);
  assert.equal(inspect(), undefined);
  assert.equal(state.last, "Only scattered shells mark this bank.");
});

test("split deposits keep their own rewards and no date is shown for an empty or gathered site", () => {
  const state = freshForest();
  state.day = 7;
  state.water.bay.valve = "split";
  state.water.pools.north.stock = 3;
  bayDawn(state);
  state.day = 10;
  const before = state.food;
  for (const [site, amount] of [["main", 0], ["west", 3], ["east", 2]] as const) {
    state.player = { ...geography.bay.sites[site] };
    const actions = bayActions(state);
    actions.find((entry) => entry.id === "water-read-drift")!.run();
    const gather = actions.find((entry) => entry.id === "water-gather-drift");
    if (amount === 0) {
      assert.equal(gather, undefined);
      assert.equal(state.last, "Only scattered shells mark this bank.");
    } else {
      assert.match(state.last, /Collect in daylight through Day 12/);
      assert.equal(gather?.label, `Collect return-flow food · ${amount} food`);
      gather!.run();
      const next = bayActions(state);
      assert.equal(next.some((entry) => entry.id === "water-gather-drift"), false);
      next.find((entry) => entry.id === "water-read-drift")!.run();
      assert.match(state.last, /^The drift line has already been gathered\.(?!.*Collect)/);
    }
  }
  assert.equal(state.food - before, 5);
});
