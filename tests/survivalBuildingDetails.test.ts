import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalBuildingDetails } from "@/survival/survivalBuildingDetails.js";

test("Chest inspection counts distinct positive stocks, not total items", () => {
  const chest = { hp: 37, stock: { wood: 99, stone: 1, quartz: 0 } };
  const run = {
    plans: { chest: { name: "Wooden Chest" } },
    survival: { facilityStates: { "804": chest } },
  };
  assert.deepEqual(survivalBuildingDetails(run, "804", "chest"), {
    title: "Wooden Chest",
    rows: [
      ["Durability", "37 / 40"],
      ["Item types", "2 / 12 · Up to 99 each"],
    ],
  });
  chest.stock = { wood: 0, stone: 0, quartz: 0 };
  assert.deepEqual(survivalBuildingDetails(run, "804", "chest").rows[1], [
    "Item types",
    "0 / 12 · Up to 99 each",
  ]);
});
