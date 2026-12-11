import assert from "node:assert/strict";
import { test } from "node:test";
import { createFarmWatering } from "@/survival/farmWatering.js";

test("wheat watering reports the current stored moisture without spending twice", () => {
	const messages: string[] = [];
	const water = createFarmWatering(
		{
			getState: () => ({ survival: { myth: {} } }),
			getWell: () => ({ x: 9, y: 13 }),
			layRaidIce: () => false,
			actionAt: () => {},
			sparks: () => {},
		},
		{ sameTile: () => false, say: (text: string) => messages.push(text) },
	);
	const cell = { x: 4, y: 16 };
	const stock = { water: 6 };
	const wheat = { crop: "zuowu-0001", growth: 0, water: 0 };
	const pour = () =>
		water(cell, null, cell.x, cell.y, cell, 1, stock, wheat, null);
	assert.equal(pour(), true);
	assert.equal(wheat.water, 21);
	assert.equal(stock.water, 5);
	assert.match(messages.at(-1) ?? "", /21 s of soil moisture/);

	wheat.water = 2.5;
	assert.equal(pour(), undefined);
	assert.equal(wheat.water, 2.5);
	assert.equal(stock.water, 5);
	assert.match(messages.at(-1) ?? "", /3 s stored\. No water used/);

	wheat.water = 2;
	assert.equal(pour(), true);
	assert.equal(wheat.water, 21);
	assert.equal(stock.water, 4);
});
