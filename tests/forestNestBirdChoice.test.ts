import assert from "node:assert/strict";
import { test } from "node:test";
import { availableActions, interact } from "@/features/forestEdge/sim/commands";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance, freshForest } from "@/features/forestEdge/sim/state";
import { geography } from "@/features/forestEdge/sim/waterState";

const { nest: timing, shore } = geography;

function southDock() {
  const state = freshForest();
  state.day = 7;
  state.minute = timing.landing;
  state.water.nest.berth = "south";
  state.player = { ...shore.south.bank };
  return state;
}

for (const choice of ["tied", "loose", "retied", "after dawn"] as const) {
  test(`the south mooring makes the dawn bird tradeoff clear: ${choice}`, () => {
    const state = southDock();
    const label = () =>
      availableActions(state).find(({ id }) => id === "water-toggle-mooring")
        ?.label;

    assert.match(label()!, /Skips tomorrow’s nest birds/);
    if (choice === "loose" || choice === "retied") {
      assert.ok(interact(state, "water-toggle-mooring"));
      if (choice === "retied")
        assert.ok(interact(state, "water-toggle-mooring"));
    }
    advance(state, balance.dusk - state.minute);
    advance(state, balance.dayEnd - state.minute);
    assert.equal(state.day, 8);
    if (choice === "after dawn") {
      assert.equal(label(), "Loosen the mooring rope");
      assert.ok(interact(state, "water-toggle-mooring"));
    }
    advance(state, timing.watch - state.minute);
    assert.equal(interact(state, "water-watch-nestbirds"), choice !== "loose");
    assert.equal(state.water.chamber.roots, choice !== "loose");
    advance(state, timing.seed - state.minute);
    assert.equal(
      state.water.habitat.patches.south?.stage,
      choice === "loose" ? undefined : "seed",
    );
    if (choice === "loose") {
      advance(state, timing.landing - state.minute);
      assert.equal(state.water.nest.berth, "north");
      assert.equal(state.water.nest.flight, null);
      assert.equal(state.water.chamber.rope, false);
    }
  });
}
