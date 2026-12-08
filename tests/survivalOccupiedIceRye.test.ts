import assert from "node:assert/strict";
import { test } from "node:test";
import { createFarmCultivatedTools } from "@/survival/farmCultivatedTools.js";
import {
	createPlantRegistry,
	spawnPlant,
	tileKey,
} from "@/systems/survival/plantSystem";

test("an occupied valid shore explains the actual blocker and keeps the reed root", () => {
	const registry = createPlantRegistry();
	const existing = spawnPlant(registry, "mire_reed", 4, 16);
	assert.ok(existing);
	const messages: string[] = [];
	const stock = { reed_root: 2 };
	const action = { nextWork: 0 };
	const tools = createFarmCultivatedTools(
		{
			heldQuickItem: () => ({ key: "reed_root" }),
			isSurvivalNearWater: () => true,
			getSurvivalTerrainTag: () => "shore",
			getWildlife: () => [],
			actionAt() {},
			sparks() {},
		},
		action,
		{
			featureAt: () => false,
			say(message: string) {
				messages.push(message);
			},
		},
		{},
	);
	const cell = { x: 4, y: 16 };
	const plant = () =>
		tools.actPlant(cell, 1, registry, 4, 16, 804, cell, stock, null, null);

	assert.equal(plant(), undefined);
	assert.deepEqual(messages, [
		"This tile is occupied. Choose an empty swamp or shore tile near water.",
	]);
	assert.equal(stock.reed_root, 2);
	assert.equal(action.nextWork, 0);
	assert.equal(registry.get(tileKey(4, 16)), existing);

	registry.clear();
	assert.equal(plant(), true);
	assert.equal(stock.reed_root, 1);
	assert.equal(registry.get(tileKey(4, 16))?.plantId, "mire_reed");
});
