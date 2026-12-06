import assert from "node:assert/strict";
import { test } from "node:test";
import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import { detonateResinBarrel } from "@/systems/world/regionEffects";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("A resin barrel emits the named notice and blast once", () => {
  const sys = getTestSystems();
  const state = createTestRun({ systems: sys });
  const barrel = sys.world.objects.get("burnt_caravan_barrel_1");
  assert.ok(barrel);
  const events: GameEvent[] = [];
  assert.equal(detonateResinBarrel(state, sys, barrel.id, events), true);
  assert.equal(state.changesByObjectId[barrel.id]?.opened, true);
  assert.deepEqual(
    events
      .filter((event) => event.type === EVT.notice)
      .map((event) => event.payload.message),
    ["The resin barrel burst."],
  );
  assert.equal(
    events.filter((event) => event.payload.kind === "barrel_blast").length,
    1,
  );
  const eventCount = events.length;
  assert.equal(detonateResinBarrel(state, sys, barrel.id, events), false);
  assert.equal(events.length, eventCount);
});
