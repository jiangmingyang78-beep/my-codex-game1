import assert from "node:assert/strict";
import test from "node:test";
import { type AutomationCell, FloodFillAutomationSystem } from "@/core/floodFillAutomationSystem";
import { MachineGroupScheduler } from "@/core/machineGroupScheduler";
import {
  advanceMachine, cyclicMachineRecipes, machineSalvage,
  type ContainerDirection, type MachineState,
} from "@/core/machineProcessing";
import { facilities, readFacility } from "@/systems/survival/facilities";

const capacity = { stackSize: 10, chestTypes: 2 };
const spec = { recipe: "charBlock", seconds: 2, wear: 1 };
const recipe = { cost: { wood: 2 }, count: 2 };
const state = (stock: Record<string, number> = {}, direction?: ContainerDirection): MachineState =>
  ({ hp: 2, progress: 0, stock, direction });
const cell = (x: number, y: number, kind: AutomationCell["kind"]): AutomationCell =>
  ({ id: `${x},${y}`, x, y, kind });

test("cyclic floor rings visit once, splitting and merging only nearby groups", () => {
  const topology = new FloodFillAutomationSystem(4);
  topology.reset([
    cell(-1, 0, "container"), cell(0, 0, "path"), cell(1, 0, "path"),
    cell(0, 1, "path"), cell(1, 1, "path"), cell(2, 0, "machine"),
    cell(20, 20, "container"), cell(21, 20, "machine"),
  ]);
  const distant = topology.at(20, 20);
  assert.equal(topology.at(0, 0)?.cells.length, 6);
  assert.equal([...topology.processingGroups()].length, 2);
  topology.set(0, 0);
  assert.equal(topology.at(-1, 0)?.cells.length, 1);
  assert.equal(topology.at(2, 0)?.cells.length, 4);
  assert.equal(topology.at(20, 20), distant);
  topology.set(0, 0, cell(0, 0, "path"));
  assert.equal(topology.at(-1, 0), topology.at(2, 0));
  assert.equal(topology.at(20, 20), distant);
  const revision = topology.revision;
  topology.set(0, 0, cell(0, 0, "path"));
  assert.equal(topology.revision, revision);
});

test("configurable eight-neighbor topology connects diagonal registered units", () => {
  const nodes = [cell(0, 0, "container"), cell(1, 1, "machine")];
  const topology = new FloodFillAutomationSystem(8);
  topology.reset(nodes);
  assert.equal([...topology.groups()].length, 1);
  assert.equal(topology.at(0, 0), topology.at(1, 1));
});

test("a full output stays in the processor after reload and moves exactly once when space opens", () => {
  const input = state({ wood: 2 }, "input");
  const output = state({ charBlock: 9, stone: 10 }, "output");
  let machine = state();
  advanceMachine(machine, spec, recipe, [input, output], 1, capacity);
  assert.equal(machine.job, "working");
  assert.deepEqual(input.stock, {});
  advanceMachine(machine, spec, recipe, [input, output], 1, capacity);
  assert.equal(machine.job, "ready");
  assert.equal(machine.hp, 1);
  assert.equal(output.stock.charBlock, 9, "no partial insertion");
  machine = readFacility(facilities.processor, JSON.parse(JSON.stringify(machine)));
  assert.equal(machine.job, "ready");
  for (let i = 0; i < 100; i++) advanceMachine(machine, spec, recipe, [input, output], 1, capacity);
  assert.equal(machine.hp, 1);
  assert.deepEqual(machineSalvage(machine, spec, recipe), { charBlock: 2 });
  output.stock.charBlock = 8;
  advanceMachine(machine, spec, recipe, [input, output], 1, capacity);
  assert.equal(output.stock.charBlock, 10);
  assert.equal(machine.job, undefined);
  advanceMachine(machine, spec, recipe, [input, output], 1, capacity);
  assert.equal(output.stock.charBlock, 10);
});

test("direction rules and matching-stack priority route ingredients and products independently", () => {
  const input = state({ wood: 2 }, "input");
  const empty = state({ wood: 8 }, "output");
  const matching = state({ charBlock: 7 }, "both");
  const machine = state();
  advanceMachine(machine, spec, recipe, [empty, matching, input], 2, capacity);
  assert.deepEqual(input.stock, {});
  assert.deepEqual(empty.stock, { wood: 8 });
  assert.deepEqual(matching.stock, { charBlock: 9 });
  advanceMachine(machine, spec, recipe, [empty, matching], 2, capacity);
  assert.equal(machine.job, undefined, "output-only wood cannot fund another batch");
  assert.deepEqual(empty.stock, { wood: 8 });
});

test("missing mixed inputs never debit chests, and cyclic recipes are rejected", () => {
  const chest = state({ wood: 2 });
  const machine = state();
  advanceMachine(machine, spec, { cost: { wood: 2, ore: 1 }, count: 2 }, [chest], 2, capacity);
  assert.deepEqual(chest.stock, { wood: 2 });
  assert.equal(machine.job, undefined);
  assert.equal(cyclicMachineRecipes({ charBlock: recipe, bread: { cost: { wheat: 2 }, count: 1 } }), false);
  assert.equal(cyclicMachineRecipes({ a: { cost: { a: 1 }, count: 2 } }), true);
  assert.equal(cyclicMachineRecipes({ a: { cost: { b: 1 }, count: 2 }, b: { cost: { a: 1 }, count: 2 } }), true);
});

test("registered simulation groups stop feeding across a removed connector", () => {
  const topology = new FloodFillAutomationSystem(4);
  topology.reset([cell(0, 0, "container"), cell(1, 0, "path"), cell(2, 0, "machine")]);
  const scheduler = new MachineGroupScheduler(topology, 0.25, capacity);
  const chest = state({ wood: 4 });
  const machine = state();
  const tick = (dt: number) => scheduler.step(dt, () => ({ state: machine, spec, recipe }), () => chest);
  tick(1);
  assert.equal(machine.job, "working");
  assert.deepEqual(machineSalvage(machine, spec, recipe), { wood: 2 });
  assert.deepEqual(chest.stock, { wood: 2 });
  topology.set(1, 0);
  tick(3);
  assert.deepEqual(machine.stock, { charBlock: 2 });
  assert.deepEqual(chest.stock, { wood: 2 });
  topology.set(1, 0, cell(1, 0, "path"));
  tick(2);
  assert.deepEqual(chest.stock, { charBlock: 2 });
  assert.equal(machine.hp, 0);
});
