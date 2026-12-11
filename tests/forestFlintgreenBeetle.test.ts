import assert from "node:assert/strict";
import { test } from "node:test";
import { freshForest, rocks } from "@/features/forestEdge/sim/state";
import { drawFlintgreenGroundBeetle } from "@/features/forestEdge/view/flintgreenGroundBeetle";

test("The ground beetle scurries at a real rock and takes shelter from a nearby walker", () => {
  assert(rocks.some(({ x, y }) => x === 12 && y === 4));
  const state = freshForest();
  const line = (tick: number) => {
    const marks: number[][] = [];
    drawFlintgreenGroundBeetle(
      (color, x, y, width) => {
        if (color === "#86a184") marks.push([x, y, width]);
      },
      state,
      tick,
    );
    return marks;
  };
  state.minute = 929;
  assert.deepEqual(line(0), []);
  state.minute = 930;
  assert.deepEqual(line(0), [
    [198, 77, 1],
    [199, 77, 1],
  ]);
  assert.deepEqual(line(1), [
    [199, 77, 1],
    [200, 77, 1],
  ]);
  assert.deepEqual(line(2), [
    [200, 77, 1],
    [201, 77, 1],
  ]);
  assert.deepEqual(line(6), line(0));
  state.player = { x: 11, y: 4 };
  assert.deepEqual(line(0), []);
  state.player = { x: 10, y: 4 };
  assert.equal(line(0).length, 2);
  state.minute = 1080;
  assert.deepEqual(line(0), []);
});
