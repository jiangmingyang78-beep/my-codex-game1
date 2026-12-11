import assert from "node:assert/strict";
import { test } from "node:test";
import { interact } from "@/features/forestEdge/sim/commands";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance, freshForest } from "@/features/forestEdge/sim/state";
import { distance } from "@/features/forestEdge/sim/terrain";
import { geography } from "@/features/forestEdge/sim/waterState";

for (const scenario of [
  "gather",
  "split",
  "protected",
  "first-return",
] as const) {
  test(`Backbay on-site inspection follows the actual ${scenario} patrol`, () => {
    const state = freshForest();
    const { main } = geography.bay.sites;
    state.player = { x: main.x, y: main.y };
    const expired = scenario === "first-return";
    state.day = expired ? 11 : 10;
    state.wolfRetreat = expired || scenario === "protected" ? 11 : 0;
    Object.assign(state.water.bay, {
      shape: scenario === "split" ? "split" : "gather",
      laid: 7,
      load: 5,
      lastDeer: state.day - 1,
      lastWolf: 9,
    });
    const risk = scenario === "gather" || expired;
    assert.equal(interact(state, "water-read-drift"), true);
    assert.equal(state.last.includes("After dusk,"), risk);
    const { label, at } = state.water.notes["bay-main"];
    assert.equal(label.startsWith("Backbay:"), true);
    assert.deepEqual(at, { x: main.x, y: main.y });

    advance(state, balance.dusk - state.minute);
    const night = state.night;
    assert.ok(night);
    const before = structuredClone(night.wolf);
    assert.equal(
      before.some((cell) => distance(cell, geography.bay.narrows) === 0),
      risk,
    );
    if (scenario === "protected") assert.equal(before.length, 0);
    assert.equal(interact(state, "water-read-drift"), true);
    assert.equal(state.last.includes("Take the high bank."), risk);
    assert.doesNotMatch(state.last, /After dusk,/);
    assert.equal(state.water.notes["bay-main"].label, label);
    assert.deepEqual(state.water.notes["bay-main"].at, at);
    assert.deepEqual(night.wolf, before);
    if (scenario === "protected")
      assert.match(state.last, /Wolf tracks from Night 9 cross the narrows/);
  });
}
