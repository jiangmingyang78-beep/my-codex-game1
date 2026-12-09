import assert from "node:assert/strict";
import test from "node:test";
import { terrainResistanceRows } from "@/game/scenes/enemyTerrainResistance";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { stepRunEnvironment } from "@/systems/world/runElements";
import {
  addTestEnemy,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

test("F1 terrain resistance follows the actual ground burn rule in and out of Stage IV", () => {
  const sys = getTestSystems();
  const definition = sys.data.enemies.get("cinder_husk");
  assert.ok(definition);
  for (const stage of [0, 4] as const) {
    const state = createTestRun({ systems: sys });
    const foe = addTestEnemy(state, sys, definition.id, { x: 1416, y: 488 });
    getInkState(state).stage = stage;
    assert.ok(
      state.elements.ignite(
        88,
        30,
        { snowy: () => true, fireproof: () => false, flammable: () => true },
        [],
      ),
    );
    const health = foe.hp;
    stepRunEnvironment(state, sys, 1.5, []);
    assert.equal(foe.hp, stage === 4 ? health - 1 : health);
    assert.deepEqual(
      terrainResistanceRows(state, definition.elementResistance),
      [
        [
          "Terrain resistance",
          stage === 4 ? "Bypassed in Stage IV" : "Burn immune",
        ],
      ],
    );
    assert.deepEqual(terrainResistanceRows(state), []);
  }
});

test("terrain resistance summarizes both effects without applying them", () => {
  const state = createTestRun();
  assert.deepEqual(terrainResistanceRows(state, { burn: 0.4, chill: 1 }), [
    ["Terrain resistance", "Burn resistance 40% · Chill immune"],
  ]);
});
