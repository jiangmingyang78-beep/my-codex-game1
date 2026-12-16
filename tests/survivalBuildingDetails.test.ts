import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalBuildInspection } from "@/survival/survivalBuildInspection.js";
import { survivalBuildingDetails } from "@/survival/survivalBuildingDetails.js";

test("Chest inspection counts distinct positive stocks, not total items", () => {
	const chest = { hp: 37, stock: { wood: 99, stone: 1, quartz: 0 } };
	const run = {
		plans: { chest: { name: "Wooden Chest" } },
		survival: { builds: { "804": "chest" }, facilityStates: { "804": chest } },
	};
	assert.deepEqual(survivalBuildInspection(run, "804"), {
		title: "Wooden Chest",
		rows: [
			["Durability", "37 / 40"],
			["Item types", "2 / 12 · Up to 99 each"],
			["Automation role", "Input and output · Supplies and receives items"],
			["Linked processors", "0"],
		],
	});
	chest.stock = { wood: 0, stone: 0, quartz: 0 };
	assert.deepEqual(survivalBuildInspection(run, "804").rows[1], [
		"Item types",
		"0 / 12 · Up to 99 each",
	]);
});

test("Full chest types are distinct from every chest stack being full", () => {
  const stock = Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [`item-${i}`, 99]),
  );
  const run = {
    plans: { chest: { name: "Wooden Chest" } },
    survival: { facilityStates: { "804": { hp: 40, stock } } },
  };
  const status = () => survivalBuildingDetails(run, "804", "chest").rows[2];
  assert.deepEqual(status(), [
    "Storage",
    "All stacks full. Withdraw items to make room.",
  ]);
  stock["item-0"] = 98;
  assert.deepEqual(status(), [
    "Storage",
    "No room for new item types. Matching stacks can still fit more.",
  ]);
  stock["item-0"] = 0;
  assert.equal(status(), undefined);
});

test("Animal Pen lists its animals in order without filtering into a new array", () => {
  const at = { x: 72, y: 248 };
  const animals = [
    { home: at, kind: "hen", feed: 12, ready: false },
    { home: { ...at, x: 88 }, kind: "not-here", feed: 0, ready: true },
    { home: at, kind: "ewe", feed: 0, ready: true },
  ];
  let filteredArrays = 0;
  const filter = animals.filter.bind(animals);
  animals.filter = (predicate) => {
    filteredArrays++;
    return filter(predicate);
  };
  const run = {
    plans: { coop: { name: "Animal Pen" } },
    survival: { facilityStates: {}, animals },
    contentById: new Map([["hen", { name: "Snow Hen" }], ["ewe", { name: "Snow Sheep" }]]),
  };
  for (let read = 0; read < 24; read++) {
    assert.deepEqual(survivalBuildingDetails(run, "4,15", "coop").rows, [
      ["Condition", "Intact"],
      ["Snow Hen", "Ready in 12 s"],
      ["Snow Sheep", "Ready to collect"],
    ]);
  }
  assert.equal(filteredArrays, 0);
});