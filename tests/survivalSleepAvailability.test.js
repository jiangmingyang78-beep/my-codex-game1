import assert from "node:assert/strict";
import test from "node:test";
import { sleepBlocker } from "@/survival/sleepAvailability.js";

test("rest status shares the action's exact night, raid and peaceful rules", () => {
  const clock = { day: 3, nightStart: 130 };
  const survival = { peacefulNight: false, raid: { day: 3, stage: "waiting" } };
  assert.equal(
    sleepBlocker(survival, clock, 128.5),
    "You can sleep when night begins in 2 s.",
  );
  assert.equal(
    sleepBlocker(survival, clock, 130),
    "A raid is due tonight. Wait until it ends before sleeping.",
  );
  survival.raid.stage = "active";
  assert.equal(
    sleepBlocker(survival, clock, 135),
    "Raid in progress. Defeat the raiders before sleeping.",
  );
  survival.peacefulNight = true;
  assert.equal(sleepBlocker(survival, clock, 135), null);
  survival.peacefulNight = false;
  survival.raid.day++;
  assert.equal(sleepBlocker(survival, clock, 135), null);
});
