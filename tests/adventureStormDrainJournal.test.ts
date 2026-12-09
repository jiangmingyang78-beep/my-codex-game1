import assert from "node:assert/strict";
import test from "node:test";
import { buildFieldJournal } from "@/game/session/fieldJournal";
import { tickHeldTorch } from "@/systems/world/runLight";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("the journal's current storm factor matches real nighttime torch ticks with carried gear", () => {
  const sys = getTestSystems();
  const cases = [
    { region: "frost_ridge", stock: {}, factor: 1.35 },
    { region: "frost_ridge", stock: { fur_cloak: 1 }, factor: 1.0125 },
    { region: "frost_ridge", stock: { iron_helm: 1 }, factor: 1.1475 },
    {
      region: "frost_ridge",
      stock: { fur_cloak: 1, iron_helm: 1 },
      factor: 0.81,
    },
    { region: "beacon", stock: {}, factor: 1.2 },
    { region: "beacon", stock: { fur_cloak: 1, iron_helm: 1 }, factor: 0.72 },
  ];
  for (const { region, stock, factor } of cases) {
    const state = createTestRun({
      regionId: region,
      phase: "night",
      hero: { inFire: false, light: 80 },
      inventory: { ...stock },
    });
    const help = buildFieldJournal(state, sys, []).location.hazard;
    assert.ok(help.includes(`outside firelight: ×${factor} from this region`));
    assert.match(help, /Fur Cloak or Heavy Wrought-Iron Helm/);

    tickHeldTorch(state, sys, 1, [], () => false);
    const regionalDrain = 80 - state.hero.light;
    state.hero.light = 80;
    state.regionId = "camp_edge";
    tickHeldTorch(state, sys, 1, [], () => false);
    const neutralDrain = 80 - state.hero.light;
    assert.ok(neutralDrain > 0);
    assert.ok(Math.abs(regionalDrain / neutralDrain - factor) < 1e-10);
    state.regionId = region;
    state.phase = "day";
    state.hero.light = 80;
    tickHeldTorch(state, sys, 1, [], () => false);
    assert.equal(state.hero.light, 80);
  }
});
