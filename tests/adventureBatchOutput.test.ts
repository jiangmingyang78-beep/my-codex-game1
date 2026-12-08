import assert from "node:assert/strict";
import test from "node:test";
import { buildCraftView } from "@/game/session/craftView";
import { craft } from "@/systems/crafting";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

const sys = getTestSystems();

test("Adventure batch preview agrees with both material and output-stack caps", () => {
  for (const [held, expected] of [
    [0, 3],
    [18, 2],
    [20, null],
  ] as const) {
    const state = createTestRun({
      systems: sys,
      hero: sys.world.campfire,
      inventory: { berry: 7, wood: 6, ration: held },
    });
    const row = buildCraftView(state, sys).rows.find(
      (recipe) => recipe.id === "cook_ration",
    );
    assert.equal(row?.batchOutputCount, expected);
    const result = craft(state, sys, "cook_ration", true);
    assert.equal(result.ok, expected !== null);
    assert.equal(state.inventory.ration, held + (expected ?? 0));
    assert.equal(state.inventory.berry, 7 - 2 * (expected ?? 0));
    assert.equal(state.inventory.wood, 6 - (expected ?? 0));
  }
});

test("Adventure batch preview respects the number of open relay stations", () => {
  const state = createTestRun({
    systems: sys,
    hero: sys.world.campfire,
    campLevel: 3,
    inventory: { wood: 12, stone: 10, ingot: 5 },
  });
  const recipe = sys.data.recipeList.find(
    ({ output }) => output.type === "item" && output.id === "relay_kit",
  );
  assert.ok(recipe);
  state.unlockedRecipeIds.add(recipe.id);
  const sockets = sys.data.relaySocketIds.filter((id) =>
    sys.world.objects.has(id),
  );
  assert.ok(sockets.length > 1);
  for (const id of sockets.slice(1))
    state.changesByObjectId[id] = { lit: true };
  const view = buildCraftView(state, sys);
  assert.equal(view.unlitRelays, 1);
  assert.equal(
    view.rows.find((row) => row.id === recipe.id)?.batchOutputCount,
    1,
  );
  assert.ok(craft(state, sys, recipe.id, true).ok);
  assert.equal(state.inventory.relay_kit, 1);
  assert.equal(state.inventory.wood, 9);
});
