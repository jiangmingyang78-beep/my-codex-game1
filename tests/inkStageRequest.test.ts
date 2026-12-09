import assert from "node:assert/strict";
import { test } from "node:test";
import { EVT } from "@/core/events";
import { createRun } from "@/core/run";
import { getSystems } from "@/core/systems";
import type { GameEvent } from "@/core/types";
import { INK_LIMITS } from "@/features/ink/sim/inkAbilityConfig";
import { dispatchInkAction } from "@/features/ink/sim/inkGridBake";
import { getInkState } from "@/features/ink/sim/inkPolarity";

test("stage IV refusal takes precedence over the stage delay without resetting any ink state", () => {
  const sys = getSystems();
  const state = createRun({ seed: 42, systems: sys });
  const ink = getInkState(state);
  ink.stage = 4;
  ink.inverted = true;
  for (const delay of [INK_LIMITS.stageStepCooldownSec, 0]) {
    ink.stageCooldownSec = delay;
    const before = structuredClone(ink);
    const events: GameEvent[] = [];
    dispatchInkAction(state, sys, "step_stage", events);
    assert.deepEqual(ink, before);
    assert.equal(events.length, 1);
    assert.equal(events[0].type, EVT.useRefused);
    assert.deepEqual(events[0].payload, {
      reason: "ink_stage_max",
      message: "Already at Ink Stage IV.",
    });
  }
});

test("below stage IV the ordinary advance, short delay and recovery are unchanged", () => {
  const sys = getSystems();
  const state = createRun({ seed: 42, systems: sys });
  const events: GameEvent[] = [];
  const ink = getInkState(state);
  dispatchInkAction(state, sys, "step_stage", events);
  assert.equal(ink.stage, 1);
  assert.equal(ink.stageCooldownSec, INK_LIMITS.stageStepCooldownSec);
  dispatchInkAction(state, sys, "step_stage", events);
  assert.equal(ink.stage, 1);
  assert.deepEqual(events.map(({ type }) => type), [EVT.inkStageChanged]);
  dispatchInkAction(state, sys, "revert_color", events);
  assert.equal(ink.stage, 0);
  assert.ok(ink.backlashSec > 0);
});
