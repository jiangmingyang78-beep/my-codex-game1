import assert from "node:assert/strict";
import test from "node:test";
import { objectiveLine } from "@/game/session/objective";
import { BEACON_SEAL_IDS } from "@/systems/world/dawn";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("the two-seal objective names the Beacon gate's unmet camp level", () => {
  const sys = getTestSystems();
  const state = createTestRun({ campLevel: 2, seals: [...BEACON_SEAL_IDS] });
  const entry = sys.data.regions.get("beacon")?.entry;
  assert.ok(entry?.gateId);
  assert.match(
    objectiveLine(state, sys),
    /Campfire to Level 3 to open the Ridge Beacon gate/,
  );
  assert.match(objectiveLine(state, sys), /Ember Seal 2\/2/);
  state.campLevel = entry.minCampLevel;
  assert.match(objectiveLine(state, sys), /Reach the east end of the ridge/);
  state.campLevel = 2;
  state.changesByObjectId[entry.gateId] = { opened: true };
  assert.match(objectiveLine(state, sys), /Reach the east end of the ridge/);
});
