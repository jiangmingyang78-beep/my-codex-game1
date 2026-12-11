import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readSurvivalCondition,
  restoreFoodSanity,
} from "../src/frontend/src/core/survivalCouplingSystem.ts";
import { previewFoodSanity } from "../src/frontend/src/survival/provisionSanityPreview.js";

test("a provision preview is read-only and matches the actual capped Sanity recovery", () => {
  for (const [sanity, item, expected] of [
    [15, "winterleafInfusion", 20],
    [93, "winterleafInfusion", 7],
    [99.8, "winterleafInfusion", 100 - 99.8],
    [100, "winterleafInfusion", 0],
    [93, "pineTea", 0],
  ] as const) {
    const state = readSurvivalCondition({ sanity });
    const before = { ...state };
    assert.equal(previewFoodSanity(state, item), expected);
    assert.deepEqual(state, before);
    assert.equal(restoreFoodSanity(state, item, { x: 0, y: 0 }, []), expected);
    assert.ok(state.sanity <= 100);
  }
  assert.equal(previewFoodSanity(undefined, "winterleafInfusion"), 0);
});
