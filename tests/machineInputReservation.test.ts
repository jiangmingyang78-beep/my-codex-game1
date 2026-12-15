import assert from "node:assert/strict";
import test from "node:test";
import { type MachineState, advanceMachine } from "@/core/machineProcessing";

const recipe = { cost: { wood: 2, wheat: 1 }, count: 3 };
const spec = { recipe: "charBlock", seconds: 2, wear: 1 };
const capacity = { chestTypes: 4, stackSize: 99 };

test("unconnected processors do not partition empty chest lists while waiting", () => {
  let filters = 0;
  const containers: MachineState[] = [];
  containers.filter = ((predicate: (value: MachineState) => boolean) => {
    filters++;
    return Array.prototype.filter.call(containers, predicate);
  }) as typeof containers.filter;
  const state: MachineState = { hp: 12, progress: 0, stock: { wood: 2 } };
  for (let i = 0; i < 24; i++) {
    advanceMachine(state, spec, recipe, containers, 0.25, capacity);
  }
  assert.equal(filters, 0);
  assert.deepEqual(state, { hp: 12, progress: 0, stock: { wood: 2 } });

  state.stock.wheat = 1;
  advanceMachine(state, spec, recipe, containers, 0.25, capacity);
  assert.equal(state.job, "working");
  assert.deepEqual(state.stock, {});
  advanceMachine(state, spec, recipe, containers, 1.75, capacity);
  assert.equal(state.job, undefined);
  assert.equal(state.progress, 0);
  assert.equal(state.hp, 11);
  assert.deepEqual(state.stock, { charBlock: 3 });
});

test("networked processors keep own, input, then both priority and never draw from output", () => {
  const state: MachineState = { hp: 12, progress: 0, stock: { wood: 1 } };
  const both: MachineState = {
    hp: 5,
    progress: 0,
    stock: { wood: 8 },
    direction: "both",
  };
  const input: MachineState = {
    hp: 5,
    progress: 0,
    stock: { wood: 3 },
    direction: "input",
  };
  const output: MachineState = {
    hp: 5,
    progress: 0,
    stock: { wheat: 8 },
    direction: "output",
  };
  const chests = [both, input, output];

  advanceMachine(state, spec, recipe, chests, 0.25, capacity);
  assert.deepEqual(
    [state.stock, input.stock, both.stock, output.stock],
    [{ wood: 1 }, { wood: 3 }, { wood: 8 }, { wheat: 8 }],
  );
  both.stock.wheat = 1;
  advanceMachine(state, spec, recipe, chests, 2, capacity);
  assert.equal(state.hp, 11);
  assert.deepEqual(
    [state.stock, input.stock, both.stock, output.stock],
    [{}, { wood: 2 }, { wood: 8 }, { wheat: 8, charBlock: 3 }],
  );
});
