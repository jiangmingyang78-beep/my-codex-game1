import assert from "node:assert/strict";
import { test } from "node:test";
import { EVT, makeEvent } from "@/core/events";
import { describeCombatFeedback } from "@/game/session/combatEventFeedback";
import { getTestSystems } from "./fixtures/testFactories";

test("guard breaks name the target and describe its event's damage window", () => {
  const sys = getTestSystems();
  for (const [enemyId, target, durationSec] of [
    ["mill_overseer", ": Old Mill Overseer", 3],
    ["summit_pyre_warden", ": Summit Pyre Warden", 2.5],
    ["unknown", "", 3],
  ] as const) {
    const e = makeEvent(EVT.bossStaggered, 10, 10, {
      id: "boss",
      enemyId,
      damageMultiplier: 1.6,
      durationSec,
    });
    assert.deepEqual(describeCombatFeedback(e, sys), {
      toast: {
        kind: "gain",
        label: `Guard broken${target} · Takes ×1.6 damage for ${durationSec} s`,
        key: "guard:boss",
      },
      sfx: "guard_break",
    });
  }
});
