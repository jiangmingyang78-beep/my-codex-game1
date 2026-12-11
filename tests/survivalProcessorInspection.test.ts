import assert from "node:assert/strict";
import { test } from "node:test";
import recipes from "@/data/survivalRecipes.json";
import { survivalBuildingDetails } from "@/survival/survivalBuildingDetails.js";

test("F1 distinguishes ingredient deficits, complete alternative recipes and output space", () => {
  const state = {
    hp: 80,
    progress: 0,
    stock: {},
    job: undefined as string | undefined,
  };
  const run = {
    survival: { facilityStates: { "856": state } },
    stockLabels: {
      seed: "Wheat Seeds",
      wheat: "Wheat",
      wood: "Wood",
      driedHerb: "Dried Herb",
      homa_ghee: "Homa Ghee",
      sacred_ash: "Sacred Ash",
    },
    recipes,
    plans: {
      grainMill: { name: "Grain Mill" },
      agni_altar: { name: "Agni Altar" },
    },
  };
  const read = (kind = "grainMill") =>
    survivalBuildingDetails(run, "856", kind).rows.find(
      ([label]) => label === "Status",
    )?.[1];
  assert.equal(read(), "Machine stock: Need Wheat ×1");
  state.stock = { wheat: 1, seed: 98 };
  assert.equal(read(), "Waiting to start");
  state.job = "working";
  assert.equal(read(), "Processing · Room for 1 of 2 in this machine");
  state.job = undefined;
  state.stock = { wheat: 1, seed: 97 };
  assert.equal(read(), "Waiting to start");
  state.job = "working";
  assert.equal(read(), "Processing");
  state.job = "ready";
  assert.equal(read(), "Output blocked · Collect at machine");
  state.job = undefined;
  state.hp = 0;
  assert.equal(read(), "Worn out");
  state.hp = 100;
  state.stock = { wheat: 1, driedHerb: 1 };
  assert.equal(
    read("agni_altar"),
    "Machine stock: Need Homa Ghee ×1 or Need Wheat ×1 or Need Wood ×4",
  );
  state.stock = { wood: 4, driedHerb: 1, sacred_ash: 99 };
  state.job = "working";
  assert.equal(
    read("agni_altar"),
    "Processing · Room for 0 of 1 in this machine",
  );
  state.job = undefined;
  state.stock = { wood: 4, driedHerb: 1, sacred_ash: 98 };
  assert.equal(read("agni_altar"), "Waiting to start");
});
