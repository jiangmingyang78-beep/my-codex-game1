import assert from "node:assert/strict";
import test from "node:test";
import type { GameEvent } from "@/core/types";
import { stepEternalDirector } from "@/systems/eternal/eternalDirector";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { createTestRun, getTestEternalSystems } from "./fixtures/testFactories";

test("Eternal resupply notices report the total number of unspent picks", () => {
  const sys = getTestEternalSystems();
  const state = createTestRun({ systems: sys });
  const rt = createEternalRuntime(state);
  rt.phase = "combat";
  rt.nextBossSec = Number.POSITIVE_INFINITY;
  rt.spawnTimerSec = Number.POSITIVE_INFINITY;
  for (const [count, message] of [
    [1, "Resupply ready: choose one piece of gear."],
    [2, "Resupply ready: 2 gear picks available."],
    [3, "Resupply ready: 3 gear picks available."],
  ] as const) {
    rt.combatElapsedSec = rt.nextSupplySec;
    const events: GameEvent[] = [];
    stepEternalDirector(state, sys, 1 / 60, events);
    assert.equal(rt.pendingPicks, count);
    assert.deepEqual(
      events.map((event) => event.payload.message),
      [message],
    );
  }
});
