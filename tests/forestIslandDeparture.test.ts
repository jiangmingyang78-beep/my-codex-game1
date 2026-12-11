import assert from "node:assert/strict";
import { test } from "node:test";
import { advance } from "@/features/forestEdge/sim/ecology";
import { nestActions } from "@/features/forestEdge/sim/nest";
import { balance, freshForest } from "@/features/forestEdge/sim/state";
import { geography } from "@/features/forestEdge/sim/waterState";

for (const [berth, day, departure] of [
  ["north", 5, 7],
  ["north", 7, 14],
  ["south", 14, 15],
  ["south", 15, 22],
] as const) {
  test(`the ${berth} mooring at Day ${day} forecasts actual Day ${departure} departure`, () => {
    const state = freshForest();
    state.day = day;
    state.player = { ...geography.shore[berth].bank };
    state.water.nest.berth = berth;
    const offered = () => nestActions(state, () => {});
    offered()
      .find((action) => action.id === "water-toggle-mooring")
      ?.run();
    const direction = berth === "north" ? "south" : "north";
    const expected = `The island will drift ${direction} at dawn on Day ${departure}.`;
    assert.equal(state.last, expected);
    offered()
      .find((action) => action.id === "water-read-mooring")
      ?.run();
    assert.equal(state.last, expected);
    assert.equal(state.water.notes[`mooring-${berth}`]?.label, expected);
    do {
      advance(state, balance.dusk - state.minute);
      advance(state, balance.dayEnd - state.minute);
      if (state.day < departure) assert.equal(state.water.nest.voyage, null);
    } while (state.day < departure);
    assert.deepEqual(state.water.nest.voyage, {
      day: departure,
      side: direction,
    });
  });
}
