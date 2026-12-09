import assert from "node:assert/strict";
import test from "node:test";
import { buildCraftView } from "@/game/session/craftView";
import { craftAvailability } from "@/systems";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Relay crafting distinguishes covered fire stations from no remaining stations", () => {
  const sys = getTestSystems();
  const state = createTestRun({
    systems: sys,
    hero: { x: sys.world.campfire.x, y: sys.world.campfire.y },
    campLevel: 2,
    inventory: { wood: 6, stone: 4, ingot: 2, relay_kit: 1 },
  });
  state.unlockedRecipeIds.add("make_relay");
  const row = () =>
    buildCraftView(state, sys).rows.find(({ id }) => id === "make_relay");
  assert.equal(row()?.blockedReason, null);
  assert.equal(row()?.batchOutputCount, 1);
  state.inventory.relay_kit = 2;
  assert.equal(
    row()?.blockedReason,
    "Your pack holds up to 2 Relay Braziers. Use one at a fire station first.",
  );
  state.changesByObjectId.old_mill_relay = { lit: true };
  const cap = craftAvailability(state, sys, "make_relay");
  assert.ok(!cap.ok);
  assert.equal(cap.reason, "no_free_relay_slot");
  assert.equal(
    row()?.blockedReason,
    "You already carry a Relay Brazier for every unlit fire station.",
  );

  for (const object of sys.world.objectList)
    if (object.kind === "relay_socket")
      state.changesByObjectId[object.id] = { lit: true };
  state.inventory.relay_kit = 0;
  assert.equal(row()?.blockedReason, "No unlit fire stations remain.");
});
