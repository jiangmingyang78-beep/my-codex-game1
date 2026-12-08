import assert from "node:assert/strict";
import test from "node:test";
import { fixtureRadius, forEachFireSource } from "@/systems/campCircle";
import { interact } from "@/systems/world/interact";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Fire stations and mirror lamps emit their configured radius only after lighting", () => {
  const sys = getTestSystems();
  const state = createTestRun({ systems: sys, inventory: { relay_kit: 2 } });
  const sources = () => {
    const output = new Map<string, number>();
    forEachFireSource(state, sys, (_x, _y, radius, id) => {
      output.set(id, radius);
    });
    return output;
  };
  const relay = sys.world.objects.get("old_mill_relay");
  const mirror = sys.world.objects.get("blackened_outpost_lamp_1");
  assert.ok(relay && mirror);
  for (const [object, radius] of [
    [relay, 5],
    [mirror, 4.5],
  ] as const) {
    assert.equal(fixtureRadius(object.kind, sys) / sys.data.tileSize, radius);
    assert.equal(sources().has(object.id), false);
    Object.assign(state.hero, { x: object.x, y: object.y });
    assert.equal(interact(state, sys, object.id).ok, true);
    assert.equal(sources().get(object.id), radius * sys.data.tileSize);
  }
  assert.equal(state.inventory.relay_kit, 1);
  assert.equal(interact(state, sys, relay.id).ok, false);
  assert.equal(state.inventory.relay_kit, 1);
});
