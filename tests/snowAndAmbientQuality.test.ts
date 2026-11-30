import assert from "node:assert/strict";
import { createRun, step } from "@/core";
import { loadRun, saveRun } from "@/core/save";
import { sanitizeRunState } from "@/core/snapshot";
import { createAmbientBudget } from "@/systems/survival/ambientBudget";
import { snowGust } from "@/systems/survival/weatherRenderer";
import { it } from "./fixtures/it";
import { createMemoryStorage, getTestSystems } from "./fixtures/testFactories";

it("Adventure trail snow lingers through clear weather and survives a save", () => {
  const sys = getTestSystems();
  const state = createRun({ seed: 52 });
  assert.equal(state.arenaSeed, 52);
  const terrain = state.trailSnow;
  const tiles = sys.world.tiles.slice();
  state.weather.weatherId = "light_snow";
  state.weather.remainingSec = 50;
  step(state, { sec: 0.1 }, sys);
  const snow = state.trailSnow;
  assert.ok(snow > terrain);
  state.weather.weatherId = "clear";
  step(state, { sec: 0.1 }, sys);
  assert.ok(state.trailSnow > 0 && state.trailSnow < snow);
  assert.equal(sanitizeRunState(state, sys).trailSnow, state.trailSnow);
  const storage = createMemoryStorage();
  assert.ok(saveRun(storage, state, sys).ok);
  assert.equal(loadRun(storage, sys).snapshot?.trailSnow, state.trailSnow);
  const { trailSnow: _snow, ...oldSave } = state;
  assert.equal(sanitizeRunState(oldSave, sys).trailSnow, 0);
  assert.deepEqual(sys.world.tiles, tiles);
});

it("Ambient particle quality drops after sustained pressure and recovers slowly", () => {
  const budget = createAmbientBudget();
  const feed = (frameMs: number, count: number) => {
    let last = 1;
    for (let i = 0; i < count; i++) last = budget.sample(frameMs);
    return last;
  };
  assert.equal(feed(25, 40), 1);
  assert.equal(feed(25, 40), 0.75);
  assert.equal(feed(20, 250), 0.75);
  assert.equal(feed(16, 190), 0.75);
  budget.resetSamples();
  assert.equal(feed(16, 252), 1);
  assert.equal(feed(500, 20), 1);
});

it("Survival snow gusts vary smoothly and repeat at the same seed and time", () => {
  const gusts = (seed: number) =>
    Array.from({ length: 120 }, (_, i) => snowGust(seed, i / 60, -92));
  const first = gusts(52);
  assert.deepEqual(first, gusts(52));
  assert.notDeepEqual(first, gusts(53));
  assert.ok(Math.max(...first) - Math.min(...first) > 2);
  assert.ok(first.every((n, i) => i === 0 || Math.abs(n - first[i - 1]) < 3));
});
