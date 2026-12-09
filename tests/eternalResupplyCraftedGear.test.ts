import assert from "node:assert/strict";
import test from "node:test";
import { craft } from "@/systems/crafting";
import { buildEternalHud } from "@/systems/eternal/eternalDirector";
import { toggleEquipment } from "@/systems/eternal/eternalLoadout";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { createTestRun, getTestEternalSystems } from "./fixtures/testFactories";

test("the Eternal HUD counts claimable resupplies without spending an earned pick", () => {
  const sys = getTestEternalSystems();
  const state = createTestRun({ systems: sys });
  state.campLevel = 3;
  state.hero.x = sys.world.campfire.x;
  state.hero.y = sys.world.campfire.y;
  state.unlockedRecipeIds.add("craft_iron_armor");
  Object.assign(state.inventory, { ingot: 2, fiber: 2 });
  for (const item of sys.data.itemList)
    if (
      item.type === "equipment" &&
      item.id !== "iron_armor" &&
      item.id !== "iron_boots"
    )
      state.inventory[item.id] = 1;
  const runtime = createEternalRuntime(state);
  runtime.phase = "combat";
  runtime.pendingPicks = 2;
  const picks = () => buildEternalHud(state, sys)?.pendingPicks;
  assert.equal(picks(), 2);

  assert.equal(craft(state, sys, "craft_iron_armor").ok, true);
  assert.equal(state.inventory.iron_armor, 1);
  assert.equal(picks(), 1);
  assert.equal(runtime.pendingPicks, 2);

  assert.equal(toggleEquipment(state, sys, "iron_boots").ok, true);
  assert.equal(state.inventory.iron_boots, 1);
  assert.equal(picks(), 0);
  assert.equal(runtime.pendingPicks, 1);
  assert.equal(toggleEquipment(state, sys, "iron_boots").ok, false);
});
