import assert from "node:assert/strict";
import test from "node:test";
import { consumeItem } from "@/systems/inventory";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Grilled Meat's preview quantities match its normal and capped gains", () => {
  const sys = getTestSystems();
  const id = "roast_meat";
  const description = sys.data.items.get(id)?.description ?? "";
  const match = /Restores (\d+) Fullness and (\d+) base Health/.exec(
    description,
  );
  assert.ok(match);
  const [, fullness, health] = match.map(Number);
  const state = createTestRun({
    hero: { hp: 2, hunger: 34 },
    inventory: { [id]: 2 },
  });
  assert.equal(consumeItem(state, sys, id).ok, true);
  assert.equal(state.hero.hp - 2, health);
  assert.equal(state.hero.hunger - 34, fullness);
  assert.equal(state.inventory[id], 1);

  state.hero.hp = 5;
  state.hero.hunger = 98;
  assert.equal(consumeItem(state, sys, id).ok, true);
  assert.equal(state.hero.hp, 6);
  assert.equal(state.hero.hunger, 100);
  assert.equal(state.inventory[id] ?? 0, 0);
});
