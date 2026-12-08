import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalWorldDetails } from "@/survival/survivalWorldDetails.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("stepwell details show the passive radius and summer conditions", () => {
	const cell = { x: 6, y: 17 };
	const details = survivalWorldDetails(
		{
			survival: {
				plots: {},
				builds: { [survivalCellKey(cell.x, cell.y)]: "baoli_stepwell" },
				facilityStates: {},
			},
			cultivatedAt: () => null,
			plans: { baoli_stepwell: { name: "Baoli Stepwell" } },
		},
		{},
	);
	assert.deepEqual(details.read({ cell }), {
		title: "Baoli Stepwell",
		rows: [
			["Condition", "Intact"],
			["Automatic refill", "Within 5 tiles · No tool needed"],
			["Summer", "Cools nearby air and recharges a carried Frost Crystal."],
		],
	});
});

test("existing enemy details preserve health, drops, and missing-target behavior", () => {
	const enemy = {
		hp: 2,
		max: 3,
		enemyId: "frost_crow",
		_def: { name: "Frost Crow Thrower" },
	};
	const details = survivalWorldDetails(
		{ enemies: [enemy], stockLabels: { feather: "Feather" } },
		{ enemyDrops: () => [{ id: "feather", count: 1, chance: 0.5 }] },
	);
	assert.deepEqual(details.read({ enemy }), {
		title: "Frost Crow Thrower",
		rows: [
			["Health", "2 / 3"],
			["Feather", "×1 · 50%"],
		],
	});
	assert.equal(details.read({ enemy: { ...enemy } }), null);
	enemy.hp = 0;
	assert.equal(details.read({ enemy }), null);
});
