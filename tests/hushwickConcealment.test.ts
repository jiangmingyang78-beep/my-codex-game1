import assert from "node:assert/strict";
import { test } from "node:test";
import { createEmberBoonState } from "@/systems/combat/emberBoons";
import {
  toggleTorchStance,
  torchPerceptionMultiplier,
} from "@/systems/world/torchStance";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Hushwick still caps the extra detection reduction at 90% while Dim", () => {
  const sys = getTestSystems();
  const concealmentBoons = [...sys.data.emberBoons.values()].filter(
    (boon) => boon.modifiers.dimConcealment,
  );
  assert.deepEqual(concealmentBoons.map(({ id }) => id), ["hushwick"]);

  const run = createTestRun({ systems: sys });
  run.emberBoons = createEmberBoonState(run.seed);
  toggleTorchStance(run, "dim", [], sys);
  const dim = torchPerceptionMultiplier(run, sys);
  assert.equal(dim, 0.5);
  for (const [rank, expected] of [[1, 0.425], [5, 0.125], [6, 0.05], [7, 0.05]]) {
    run.emberBoons.ranks.hushwick = rank;
    const observed = torchPerceptionMultiplier(run, sys);
    assert.ok(Math.abs(observed - expected) < 1e-12, `Rank ${rank}: ${observed}`);
  }
  toggleTorchStance(run, "dim", [], sys);
  assert.equal(torchPerceptionMultiplier(run, sys), 1);
});
