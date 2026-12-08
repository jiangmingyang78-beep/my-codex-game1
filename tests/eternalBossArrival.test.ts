import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import { stepEternalDirector } from "@/systems/eternal/eternalDirector";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { ETERNAL } from "@/systems/eternal/eternalRuntime";
import { createTestRun, getTestEternalSystems } from "./fixtures/testFactories";

test("the Eternal arrival warning follows actual boss spawns and numbers their waves", () => {
  const sys = getTestEternalSystems();
  const state = createTestRun({
    systems: sys,
    phase: "night",
    elapsedSec: ETERNAL.daySec + 60,
  });
  const rt = createEternalRuntime(state);
  rt.phase = "combat";
  rt.nextSupplySec = Number.POSITIVE_INFINITY;
  rt.spawnTimerSec = Number.POSITIVE_INFINITY;
  for (const [i, name] of [
    "Old Mill Overseer",
    "Summit Pyre Warden",
  ].entries()) {
    rt.combatElapsedSec = rt.nextBossSec - 0.25;
    const events: GameEvent[] = [];
    stepEternalDirector(state, sys, 0.05, events);
    assert.equal(events.length, 0);
    rt.combatElapsedSec = rt.nextBossSec;
    stepEternalDirector(state, sys, 0.05, events);
    assert.equal(rt.bossWaveCount, i + 1);
    assert.equal(events[0]?.type, EVT.enemySpawned);
    assert.equal(events[0]?.payload.enemyId, ETERNAL.bossOrder[i]);
    assert.equal(events[1]?.type, EVT.notice);
    assert.equal(
      events[1]?.payload.message,
      `Boss wave ${i + 1}: ${name} has arrived.`,
    );
    assert.equal(events[1]?.payload.tone, "warn");
  }
});
