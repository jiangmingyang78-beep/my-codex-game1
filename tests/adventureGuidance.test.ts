import assert from "node:assert/strict";
import { test } from "node:test";
import { interactionGuidance } from "@/game/ui/interactionGuidance";
import { buildCraftView } from "@/game/session/craftView";
import { craft } from "@/systems/crafting";
import { BEACON_SEAL_IDS } from "@/systems/world/dawn";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

const sys = getTestSystems();

test("the crafting panel and command agree on shortages, stack space and success", () => {
  const state = createTestRun({ systems: sys, hero: sys.world.campfire });
  const row = () => buildCraftView(state, sys).rows.find(({ id }) => id === "cook_ration")!;
  state.inventory = { wood: 1, berry: 1 };
  assert.match(row().shortfallText ?? "", /Missing/);
  const missing = craft(state, sys, "cook_ration");
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, "missing_material");
  assert.deepEqual(state.inventory, { wood: 1, berry: 1 });

  state.inventory.berry = 2;
  state.inventory.ration = sys.data.items.get("ration")!.maxStack;
  assert.ok(row().blockedReason);
  const full = craft(state, sys, "cook_ration");
  assert.equal(full.ok, false);
  if (!full.ok) assert.equal(full.reason, "inventory_full");
  assert.equal(state.inventory.berry, 2);

  delete state.inventory.ration;
  assert.equal(row().blockedReason, null);
  assert.equal(row().shortfallText, null);
  assert.ok(craft(state, sys, "cook_ration").ok);
  assert.equal(state.inventory.ration, 1);
  assert.equal(state.inventory.berry, undefined);
});

test("Ridge Beacon prompt switches from actual seal progress to the action", () => {
  const state = createTestRun({ systems: sys });
  const beacon = sys.world.objectList.find(({ kind }) => kind === "beacon");
  assert.ok(beacon);
  const prompt = () => interactionGuidance(beacon.kind, beacon.itemId, beacon.id, state, sys);
  assert.deepEqual(prompt(), { key: "E", text: "Ridge Beacon: Ember Seals 0/2" });
  state.seals.push(BEACON_SEAL_IDS[0]);
  assert.deepEqual(prompt(), { key: "E", text: "Ridge Beacon: Ember Seals 1/2" });
  state.seals.push(BEACON_SEAL_IDS[1]);
  assert.deepEqual(prompt(), { key: "E", text: "Light the Ridge Beacon" });
});

test("Relay prompt tells the player whether a brazier is still required", () => {
  const state = createTestRun({ systems: sys });
  const relay = sys.world.objects.get("old_mill_relay");
  assert.ok(relay);
  const prompt = () => interactionGuidance(relay.kind, relay.itemId, relay.id, state, sys);
  assert.deepEqual(prompt(), { key: "E", text: "Fire station: craft a Relay Brazier at the main campfire" });
  state.inventory.relay_kit = 1;
  assert.deepEqual(prompt(), { key: "E", text: "Light the fire station" });
});
