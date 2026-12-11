import assert from "node:assert/strict";
import test from "node:test";
import { survivalBuildingDetails } from "@/survival/survivalBuildingDetails.js";

test("Survival processor F1 follows the batch state, not a stock prediction", () => {
  const state = {
    hp: 100,
    progress: 0,
    stock: { wood: 2, charBlock: 99 },
    job: undefined as "working" | "ready" | undefined,
  };
  const run = {
    survival: { facilityStates: { 804: state } },
    recipes: { charBlock: { cost: { wood: 2 }, count: 1 } },
    stockLabels: { charBlock: "Kiln Charcoal" },
    plans: { processor: { name: "Automatic Charcoal Kiln" } },
  };
  const status = () =>
    survivalBuildingDetails(run, 804, "processor").rows.find(
      ([label]) => label === "Status",
    )?.[1];
  assert.equal(status(), "Waiting to start");
  state.job = "working";
  assert.equal(status(), "Processing · Room for 0 of 1 in this machine");
  state.job = "ready";
  state.hp = 0;
  assert.equal(status(), "Output blocked · Collect at machine");
  state.job = undefined;
  assert.equal(status(), "Worn out");
  assert.deepEqual(state.stock, { wood: 2, charBlock: 99 });
});
