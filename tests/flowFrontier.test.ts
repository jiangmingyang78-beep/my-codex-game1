import assert from "node:assert/strict";
import { FlowField } from "@/systems/world/flowField";
import { it } from "./fixtures/it";

it("partial route queries match full solves across moves and in-place repairs", () => {
  const n = 15;
  const half = n >> 1;
  const costs = new Float64Array(n * n).fill(1);
  const field = new FlowField(n);
  const reference = new FlowField(n);
  let goal = 0;
  const out = { x: 0, y: 0 };
  const expected = { x: 0, y: 0 };
  function move(x: number) {
    goal = x;
    field.update(goal, 0, costs);
    reference.compute(goal, 0, costs);
  }
  function query(dx: number, y: number) {
    const x = goal + dx;
    const found = field.step(x, y, out);
    assert.equal(found, reference.step(x, y, expected));
    if (found) assert.deepEqual(out, expected);
  }
  function repair(index: number, value: number) {
    costs[index] = value;
    field.update(goal, 0, costs);
    reference.update(goal, 0, costs);
  }
  function compareAll() {
    for (let y = -half; y <= half; y++) {
      for (let x = -half; x <= half; x++) query(x, y);
    }
  }

  const east = half * n + half + 1;
  costs[east] = 8;
  move(0);
  query(2, 0);
  query(0, 0);
  query(3, -2);
  move(1);
  query(0, 1);
  move(0);
  repair(east, 0);
  compareAll();
  move(-1);
  query(-1, 0);
  repair(east, 1.125);
  compareAll();
  move(3);
  query(0, 1);
  move(-1);
  compareAll();
});
