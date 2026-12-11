import assert from "node:assert/strict";
import test from "node:test";
import { interact, nearestInteractable } from "@/systems/world/interact";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

const sys = getTestSystems();

test("real outpost lamp yields the same E target to Ember Dust as soon as it is lit", () => {
  const state = createTestRun({ hero: { x: 2503.5, y: 1143.5 } });
  assert.equal(nearestInteractable(state, sys)?.id, "blackened_outpost_lamp_3");
  assert.ok(interact(state, sys).ok);
  assert.equal(nearestInteractable(state, sys)?.id, "outpost_dust_1");
  assert.ok(interact(state, sys).ok);
  assert.equal(state.inventory.ember_dust, 2);
  assert.equal(nearestInteractable(state, sys), null);
});

test("the Ice Gorge fire station does not hide repeatable story props after lighting", () => {
  const state = createTestRun({ hero: { x: 2648.5, y: 375.5 } });
  assert.equal(nearestInteractable(state, sys)?.id, "ice_gorge_relay");
  assert.equal(interact(state, sys).reason, "no_relay_kit");
  state.inventory.relay_kit = 1;
  assert.ok(interact(state, sys).ok);
  assert.equal(state.inventory.relay_kit ?? 0, 0);
  assert.equal(nearestInteractable(state, sys)?.id, "alvin_gorge_crate");
  assert.ok(interact(state, sys).ok);
  assert.equal(nearestInteractable(state, sys)?.id, "alvin_gorge_crate");
  assert.equal(interact(state, sys, "ice_gorge_relay").reason, "already_lit");
});

test("an open gate or lit beacon stops taking the automatic target; explicit gate commands stay idempotent", () => {
  const gate = createTestRun({ hero: { x: 744, y: 400 } });
  assert.equal(nearestInteractable(gate, sys)?.id, "old_mill_gate");
  assert.equal(interact(gate, sys).reason, "camp_level_too_low");
  gate.campLevel = 2;
  assert.ok(interact(gate, sys).ok);
  assert.equal(nearestInteractable(gate, sys), null);
  assert.equal(interact(gate, sys, "old_mill_gate").reason, "already_open");
  const beacon = createTestRun({ hero: { x: 3660, y: 392 } });
  assert.equal(nearestInteractable(beacon, sys)?.id, "final_beacon");
  beacon.changesByObjectId.final_beacon = { lit: true };
  assert.equal(nearestInteractable(beacon, sys), null);
});

test("seal refusals report progress at the Ridge gate and the final Beacon without consuming seals", () => {
  for (const id of ["beacon_gate", "final_beacon"]) {
    const target = sys.world.objects.get(id)!;
    const state = createTestRun({ hero: { x: target.x, y: target.y } });
    state.campLevel = 3;
    state.seals = ["old_mill_ember_seal"];
    const result = interact(state, sys, id);
    assert.equal(result.reason, "missing_seal", id);
    assert.deepEqual(result.detail, { sealsOwned: 1, sealsRequired: 2 });
    assert.equal(result.events[0].payload.message, "Ember Seals: 1/2. Find 1 more.");
    assert.equal(state.changesByObjectId[id], undefined);
    assert.deepEqual(state.seals, ["old_mill_ember_seal"]);
    state.seals.push("summit_ember_seal");
    assert.equal(interact(state, sys, id).ok, true, id);
  }
});
