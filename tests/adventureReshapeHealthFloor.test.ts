import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import { dispatchInkAction } from "@/features/ink/sim/inkGridBake";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("coarse Reshape never raises Health from below its nonlethal floor", () => {
  const sys = getTestSystems();
  for (const stage of [0, 1, 2, 3] as const) {
    for (const [before, result] of [
      [6, 4],
      [2.5, 1],
      [1.2, 1],
      [1, 1],
      [0.8, 0.8],
    ]) {
      const state = createTestRun({ hero: { hp: before, hunger: 60 } });
      const ink = getInkState(state);
      ink.stage = stage;
      const events: GameEvent[] = [];

      dispatchInkAction(state, sys, "reshape", events);
      assert.equal(state.hero.hp, result, `stage ${stage}, before ${before}`);
      assert.equal(state.hero.hunger, 46);
      assert.equal(ink.reshapeCooldownSec, 6);
      assert.equal(state.weather.weatherId, "blizzard");
      assert.equal(state.weather.remainingSec, 35);
      const receipt = events.find(
        (event) => event.type === EVT.inkWorldReshaped,
      );
      assert.equal(receipt?.payload.stage, stage);
      assert.equal(receipt?.payload.hpCapPenalty, 0);

      dispatchInkAction(state, sys, "reshape", events);
      assert.equal(events.at(-1)?.payload.reason, "reshape_cooldown");
      assert.equal(state.hero.hp, result);
      assert.equal(state.hero.hunger, 46);
    }
  }
});
