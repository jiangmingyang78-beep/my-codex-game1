import assert from "node:assert/strict";
import { FlowField } from "@/systems/world/flowField";
import { it } from "./fixtures/it";

it("revisiting a flow goal retains exact routes through later cost changes", () => {
  const n = 9;
  const field = new FlowField(n);
  const reference = new FlowField(n);
  const grid = new Float64Array(n * n).fill(1);
  const actual = { x: 0, y: 0 };
  const expected = { x: 0, y: 0 };
  const compare = (x: number) => {
    field.update(x, 0, grid);
    // Callback costs force the reference to evaluate every cell, even on return.
    reference.update(x, 0, (tx, ty) => grid[(ty + 4) * n + tx - x + 4]);
    for (let ty = -4; ty <= 4; ty++) {
      for (let tx = x - 4; tx <= x + 4; tx++) {
        const found = field.step(tx, ty, actual);
        assert.equal(found, reference.step(tx, ty, expected));
        if (found) assert.deepEqual(actual, expected);
      }
    }
  };
  grid[39] = 0;
  compare(0);
  compare(1);
  compare(0);
  grid[39] = 2.125;
  compare(0);
  compare(1);
  grid[39] = 0;
  compare(0);
  grid[41] = Number.POSITIVE_INFINITY;
  compare(0);
  for (let x = 1; x <= 40; x++) compare(x);
  compare(0);
});
