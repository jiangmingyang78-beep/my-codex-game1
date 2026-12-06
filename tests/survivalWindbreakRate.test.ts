import assert from "node:assert/strict";
import { test } from "node:test";
import {
  campProjects,
  hearth,
  tickHearth,
} from "@/systems/survival/campProjects";
import { getWeatherDef } from "@/systems/survival/weatherSystem";

test("the windbreak leaves calm fuel drain alone and reduces only the blizzard excess", () => {
  const measure = (built: boolean, weather: "clear" | "blizzard") => {
    const state = {
      stock: {},
      fuel: 120,
      campProjects: built
        ? { windHearth: { ...campProjects.windHearth.cost } }
        : {},
    };
    tickHearth(state, 1, getWeatherDef(weather).fireDrainMult, 1, false);
    return 120 - state.fuel;
  };
  const calm = measure(false, "clear");
  const unprotected = measure(false, "blizzard");
  const protectedRate = measure(true, "blizzard");
  assert.equal(measure(true, "clear"), calm);
  assert.ok(unprotected > protectedRate && protectedRate > calm);
  assert.ok(
    Math.abs(
      (protectedRate - calm) / (unprotected - calm) -
        hearth.windPenaltyFraction,
    ) < 1e-9,
  );
  assert.deepEqual(
    [calm, unprotected, protectedRate].map((rate) => rate.toFixed(2)),
    ["0.55", "0.80", "0.60"],
  );
});
