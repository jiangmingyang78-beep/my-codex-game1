import assert from "node:assert/strict";
import { test } from "node:test";
import { interactionGuidance } from "@/game/ui/interactionGuidance";
import { BEACON_SEAL_IDS } from "@/systems/world/beacon";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

const sys = getTestSystems();

test("Ridge Beacon prompt switches from actual seal progress to the action", () => {
  const state = createTestRun({ systems: sys });
  const beacon = sys.world.objectList.find(({ kind }) => kind === "beacon");
  assert.ok(beacon);
  const prompt = () => interactionGuidance(beacon.kind, beacon.itemId, beacon.id, state, sys);
  assert.equal(prompt(), "E Ridge Beacon: Ember Seals 0/2");
  state.seals.push(BEACON_SEAL_IDS[0]);
  assert.equal(prompt(), "E Ridge Beacon: Ember Seals 1/2");
  state.seals.push(BEACON_SEAL_IDS[1]);
  assert.equal(prompt(), "E Light the Ridge Beacon");
});

test("Relay prompt tells the player whether a brazier is still required", () => {
  const state = createTestRun({ systems: sys });
  const relay = sys.world.objects.get("old_mill_relay");
  assert.ok(relay);
  const prompt = () => interactionGuidance(relay.kind, relay.itemId, relay.id, state, sys);
  assert.equal(prompt(), "E Fire station: requires a Relay Brazier");
  state.inventory.relay_kit = 1;
  assert.equal(prompt(), "E Light the fire station");
});
