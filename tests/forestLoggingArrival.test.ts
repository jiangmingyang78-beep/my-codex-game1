import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePlan, step } from "@/features/forestEdge/sim/commands";
import { balance, freshForest, landmarks } from "@/features/forestEdge/sim/state";
import { loggingRoute, makeLoggingArrival } from "@/features/forestEdge/view/loggingArrival";

test("logging arrival uses stump adjacency and dusk, not time spent cutting", () => {
  const preview = makeLoggingArrival();
  for (const [minute, canCut] of [[1034, true], [1035, false]] as const) {
    const state = freshForest();
    state.minute = minute;
    const start = state.wood;
    assert.equal(preview(state), minute + 45);
    const path = loggingRoute(state)!;
    assert.equal(path.length, 9);
    for (const point of path)
      assert.equal(step(state, { x: point.x - state.player.x, y: point.y - state.player.y }), "moved");
    assert.equal(Boolean(state.night), !canCut);
    assert.equal(choosePlan(state, "side"), canCut);
    assert.equal(state.wood, start + (canCut ? 4 : 0));
  }
  const adjacent = freshForest();
  adjacent.player = { x: landmarks.board.x, y: landmarks.board.y + 1 };
  adjacent.minute = balance.dusk - 1;
  assert.equal(preview(adjacent), 1079);
  assert.equal(choosePlan(adjacent, "window"), true);
  assert.equal(preview(adjacent), null);
});
