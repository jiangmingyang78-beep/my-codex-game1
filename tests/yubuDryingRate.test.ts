import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceSurvivalCondition,
  readSurvivalCondition,
} from "@/core/survivalCouplingSystem";
import { carriesMythItem, gearEffect } from "@/systems/myth/mythEquipment";

test("carried Yubu Sandals increase the base drying rate by exactly 30 percent", () => {
  const damp = 70;
  const dries = (stock: Record<string, number>) => {
    const state = readSurvivalCondition({ wetness: damp });
    advanceSurvivalCondition(
      state,
      {
        air: 15,
        groundMoisture: 0,
        rain: 0,
        heat: 0,
        dark: false,
        elite: false,
        dryingMultiplier: carriesMythItem(stock, "yubu_sandals")
          ? gearEffect("yubu_sandals")?.dryingMultiplier
          : 1,
      },
      {},
      1,
      { x: 0, y: 0 },
      [],
    );
    return damp - state.wetness;
  };
  const base = dries({});
  assert.ok(base > 0);
  assert.ok(Math.abs(dries({ yubu_sandals: 1 }) / base - 1.3) < 1e-10);
});
