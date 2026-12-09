import assert from "node:assert/strict";
import { test } from "node:test";
import { EVT } from "@/core/events";
import { createRun } from "@/core/run";
import { getInkState, isTileScarred } from "@/features/ink/sim/inkPolarity";
import { interact } from "@/systems/world/interact";
import { getTestSystems } from "./fixtures/testFactories";

for (const [before, wood, gain, reward, receipt] of [
  [0, 2, 25, 2, "+2 Wood · Torchlight +25"],
  [90, 98, 10, 1, "+1 Wood · Torchlight +10"],
  [100, 98, 0, 1, "+1 Wood · Torch already full"],
  [100, 99, 0, 0, "Torch already full"],
  [99.999, 99, 0.001, 0, "Torchlight +<0.01"],
] as const) {
  test(`Ink Rift receipt reports actual resources at ${before} light and ${wood} Wood`, () => {
    const sys = getTestSystems();
    const state = createRun({ seed: 42, systems: sys });
    const tile = sys.world.tileSize * 2;
    state.elapsedSec = sys.data.balance.clock.daySec + 90;
    state.phase = "night";
    Object.assign(state.hero, { x: tile, y: tile, light: before });
    state.inventory.wood = wood;
    getInkState(state).stage = 4;

    const result = interact(state, sys);
    assert.equal(result.ok, true);
    assert.ok(Math.abs(state.hero.light - (before + gain)) < 1e-9);
    assert.equal(state.inventory.wood, wood + reward);
    assert.equal(result.events.at(-2)?.type, EVT.inkRiftHarvested);
    assert.deepEqual(result.events.at(-2)?.payload, {
      tx: 2,
      ty: 2,
      wood: reward,
    });
    assert.equal(
      result.events.at(-1)?.payload.message,
      `Tore an Ink Rift: ${receipt}.`,
    );
    assert.equal(isTileScarred(state, 2, 2), true);
    assert.equal(interact(state, sys).ok, false);
    assert.equal(state.inventory.wood, wood + reward);
    assert.ok(Math.abs(state.hero.light - (before + gain)) < 1e-9);
  });
}
