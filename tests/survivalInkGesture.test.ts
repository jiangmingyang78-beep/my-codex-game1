import assert from "node:assert/strict";
import test from "node:test";
import { ElementGrid } from "@/core/elementGrid";
import { INK_GESTURE as rules, INK_LIMITS } from "@/features/ink/sim/inkAbilityConfig";
import { castSurvivalInkGesture } from "@/survival/inkGestureCast.js";
import { survivalInkField, survivalInkState, tickSurvivalInk } from "@/survival/inkCombat.js";
import { survivalInkMaxHp } from "@/survival/survivalInkHealth.js";
import { createWeatherState } from "@/systems/survival/weatherSystem";

function world() {
  const tile = (point: { x: number; y: number }) => ({
    x: Math.floor(point.x / 16), y: Math.floor(point.y / 16),
  });
  return {
    mode: "survival", phase: "play",
    player: { x: 8, y: 8, hp: 6 },
    enemies: [],
    survival: { seed: 2, age: 10, hunger: 74 },
    dailyClock: { duskStart: 80, nightStart: 120 },
    DAY_SECONDS: 190,
    dayTime: 10,
    weatherState: createWeatherState(),
    elementGrid: new ElementGrid(16),
    elementTerrain: { snowy: () => true, flammable: () => false, fireproof: () => false },
    worldCell: tile,
    containsTile: () => true,
    say: () => {},
    presentElements: () => {},
    renderHud: () => {},
    writeSave: () => {},
    syncSurvivalLight: () => ({ getLightLevel: () => ({ effective: 9 }) }),
    $: () => ({ hidden: true, textContent: "" }),
  };
}

test("standalone Survival shares reshape cooldown, protects the stamp and expires it in simulation time", () => {
  const run = world();
  assert.equal(castSurvivalInkGesture(run, {
    type: "INK_GESTURE_CAST", gestureType: "seal", center: { x: 40, y: 0 },
  }), true);
  assert.equal(run.player.hp, 6 - INK_LIMITS.coarseReshapeHpCost);
  assert.equal(run.survival.hunger, 74 - INK_LIMITS.coarseReshapeHungerCost);
  const x = rules.maxReachTiles;
  assert.ok(survivalInkField(run).protectedCell(x, 0));
  assert.equal(castSurvivalInkGesture(run, "reshape"), false);
  tickSurvivalInk(run, INK_LIMITS.reshapeCooldownSec);
  assert.ok(castSurvivalInkGesture(run, "reshape"));
  assert.ok(survivalInkField(run).protectedCell(x, 0));
  tickSurvivalInk(run, rules.sealSec - INK_LIMITS.reshapeCooldownSec);
  assert.equal(survivalInkField(run).protectedCell(x, 0), false);
});

test("standalone Survival stage four reshapes weather and daylight and applies its HP cap", () => {
  const run = world();
  survivalInkState(run, true).stage = 4;
  assert.equal(castSurvivalInkGesture(run, {
    type: "INK_GESTURE_CAST", gestureType: "circle", center: { x: 4, y: 1 },
  }), true);
  assert.ok(run.dayTime >= run.dailyClock.nightStart);
  assert.equal(run.weatherState.clearUntilSec - run.survival.age, rules.clearSec);
  assert.equal(run.player.hp, survivalInkMaxHp(run.survival));
  assert.ok(run.player.hp < 6);
  assert.equal(run.survival.hunger, 74);
});
