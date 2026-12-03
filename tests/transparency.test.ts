import assert from "node:assert/strict";
import test from "node:test";
import { LookupIndex } from "../src/frontend/src/core/lookupIndex";
import { CoverageGrid } from "../src/frontend/src/shared/coverageGrid";
import { facilities, readFacility, tickFacilities } from "../src/frontend/src/systems/survival/facilities";
import { craftQuantity, splitStack, stackIntoChest, syncPack, type Slots } from "../src/frontend/src/systems/survival/packStorage";
import { survivalCellKey } from "../src/frontend/src/systems/survival/survivalBiomes";

test("lookup keeps all indexed relationships and independent chances", () => {
  const index = new LookupIndex();
  index.recipe("Torch", { wood: 2, stone: 1 }, { torch: 1 });
  index.recipe("Caravan order", { wood: 1 }, { bread: 2 }, "Supply order");
  index.fuel("wood", "Hearth", 4);
  index.enemy("wolf", "Wolf", [{ id: "wood", count: 1, chance: 0.5 }]);
  assert.deepEqual(index.get("wood", "uses").map((row) => row.kind), ["Crafting", "Supply order", "Fuel"]);
  assert.deepEqual(index.get("torch", "sources")[0].items, [{ id: "wood", count: 2 }, { id: "stone", count: 1 }]);
  assert.equal(index.enemyDrops("wolf")[0].chance, 0.5);
  assert.deepEqual(index.get("nothing", "sources"), []);
});

test("pack operations conserve stock and honor capacity including freed input slots", () => {
  const slots: Slots = [{ id: "wood", count: 15 }, null, { id: "wood", count: 9 }, { id: "stone", count: 2 }, null];
  assert.equal(splitStack(slots, 0, new Set([1, 2, 3, 4, 1]), 10), true);
  assert.deepEqual(slots.map((slot) => slot?.count), [undefined, 7, 10, 2, 7]);
  const partial: Slots = [{ id: "seed", count: 3 }, { id: "wheat", count: 2 }];
  assert.deepEqual(syncPack(partial, { seed: 5, wheat: 2 }, 2, 10), [
    { id: "seed", count: 5 },
    { id: "wheat", count: 2 },
  ]);
  assert.equal(craftQuantity({ seed: 3, wheat: 2 }, partial, { cost: { wheat: 1 }, count: 2 }, "seed", false, 2, 10), 1);
  const stock = { wood: 9, stone: 1 };
  const chest = { wood: 7, berry: 1 };
  assert.equal(stackIntoChest(stock, chest, 10), 3);
  assert.deepEqual(stock, { wood: 6, stone: 1 });
  assert.deepEqual(chest, { wood: 10, berry: 1 });
  assert.equal(craftQuantity({ wheat: 4, seed: 9 }, [], { cost: { wheat: 1 }, count: 2 }, "seed", true, 2, 10), 4);
  assert.equal(craftQuantity({ wheat: 5, seed: 9, wood: 10 }, [], { cost: { wheat: 1 }, count: 2 }, "seed", true, 3, 10), 5);
  assert.equal(craftQuantity({ wheat: 5, seed: 9, wood: 10 }, [], { cost: { wheat: 1 }, count: 4 }, "seed", true, 3, 10), 0);
});

test("the coverage grid blends overlaps and drops coverage when cleared", () => {
  const grid = new CoverageGrid(4, 4, 16);
  grid.clear(0, 0);
  grid.add(24, 24, 16, 1);
  grid.add(40, 24, 16, 3);
  const cells = new Map<string, [number, number]>();
  const paint = (x: number, y: number, color: number, alpha: number) => cells.set(`${x}:${y}`, [color, alpha]);
  grid.paint(paint);
  assert.equal(cells.size, 8);
  assert.ok(cells.get("1:1")![1] > cells.get("1:0")![1]);
  assert.notEqual(cells.get("1:1")![0], cells.get("1:0")![0]);
  cells.clear();
  grid.clear(0, 0);
  grid.paint(paint);
  assert.equal(cells.size, 0);
});

test("facility tick applies actual radius, durability and processing", () => {
  const sprinkler = survivalCellKey(5, 16);
  const processor = survivalCellKey(8, 16);
  const sentry = survivalCellKey(7, 16);
  const within = survivalCellKey(5, 18);
  const outside = survivalCellKey(5, 21);
  const states = {
    [sprinkler]: readFacility(facilities.sprinkler),
    [processor]: readFacility(facilities.processor, { stock: { wood: 2 }, hp: 1 }),
    [sentry]: readFacility(facilities.sentry),
  };
  const builds = { [sprinkler]: "sprinkler", [processor]: "processor", [sentry]: "sentry" };
  const plots = { [within]: { water: 0 }, [outside]: { water: 0 } };
  const recipes = { charBlock: { cost: { wood: 2 }, count: 1 } };
  const enemy = { hp: 4, x: 120, y: 272 };
  assert.equal(tickFacilities(states, builds, plots, recipes, [enemy], (target, damage) => { target.hp -= damage; }, 8, 16), true);
  assert.equal(plots[within].water, 12);
  assert.equal(plots[outside].water, 0);
  assert.equal(enemy.hp, 3);
  assert.equal(states[processor].hp, 0);
  assert.deepEqual(states[processor].stock, { charBlock: 1 });
});
