import assert from "node:assert/strict";
import test from "node:test";
import { EVT, makeEvent } from "@/core/events";
import { createSystems } from "@/core/systems";
import { describeCombatFeedback } from "@/game/session/combatEventFeedback";

test("Posture warnings show actual increased damage and the loss of dash", () => {
  const sys = createSystems();
  for (const [multiplier, suffix] of [
    [1.3, " · +30% damage taken"],
    [1.125, " · +13% damage taken"],
    [1, ""],
    [undefined, ""],
    [Number.POSITIVE_INFINITY, ""],
  ] as const) {
    const event = makeEvent(EVT.postureBroken, 8, 12, {
      damageMultiplier: multiplier,
      durationSec: 0.45,
    });
    assert.deepEqual(describeCombatFeedback(event, sys), {
      toast: {
        kind: "warn",
        label: `Posture broken · Dash unavailable${suffix}`,
        key: "posture:broken",
      },
      sfx: "postureBreak",
    });
  }
});
