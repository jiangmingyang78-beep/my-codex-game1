import assert from "node:assert/strict";
import test from "node:test";
import { enemyHealthRow } from "@/game/scenes/adventureEnemyHealthRow";

test("Adventure inspection shows fractional current and maximum enemy health", () => {
  assert.deepEqual(enemyHealthRow(4 - 2 * 1.35, 4.25), [
    "Health",
    "1.3 / 4.25",
  ]);
  assert.deepEqual(enemyHealthRow(0.004, 5), ["Health", "<0.01 / 5"]);
  assert.deepEqual(enemyHealthRow(1, 12), ["Health", "1 / 12"]);
});
