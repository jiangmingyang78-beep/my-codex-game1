import assert from "node:assert/strict";
import test from "node:test";
import { ElementGrid, type ElementTerrain } from "@/core/elementGrid";
import { activateMythTool } from "@/survival/mythGearRuntime";
import { readMythState } from "@/systems/myth/mythState";

const terrain: ElementTerrain = {
	snowy: () => false,
	fireproof: () => false,
	flammable: () => true,
};

const messages = [
	"Tengu Fan: Gust released.",
	"Tengu Fan put out 1 burning tile.",
	"Tengu Fan put out 2 burning tiles.",
];

for (const count of [0, 1, 2]) {
	test(`Tengu Fan reports ${count} actual extinguished tiles and ignores other fires`, () => {
		const grid = new ElementGrid(16, 52);
		const stock = { tengu_uchiwa: 1 };
		const survival = { age: 20, hunger: 80, stock, myth: readMythState() };
		const first = [11, 10] as const;
		const second = [12, 10] as const;
		const behind = [9, 10] as const;
		const tooFar = [15, 10] as const;
		const targets = [first, second].slice(0, count);
		for (const [x, y] of [...targets, behind, tooFar]) {
			assert.equal(grid.ignite(x, y, terrain, []), true);
		}
		const receipts: string[] = [];
		const run = {
			survival,
			player: { x: 168, y: 168, dx: 1, dy: 0 },
			enemies: [],
			worldCell: () => ({ x: 10, y: 10 }),
			elementGrid: grid,
			presentElements: () => {},
			survivalHud: () => {},
			writeSave: () => true,
			say: (message: string) => receipts.push(message),
		};
		assert.equal(activateMythTool(run, "tengu_uchiwa", { x: 12, y: 10 }), true);
		for (const [x, y] of targets) assert.equal(grid.at(x, y)?.burning, 0);
		assert.ok(grid.at(...behind)!.burning > 0);
		assert.ok(grid.at(...tooFar)!.burning > 0);
		assert.equal(survival.hunger, 76);
		assert.deepEqual(survival.myth.equipment?.tengu_uchiwa, {
			readyAtAgeSec: 26,
			fogUntilAgeSec: 35,
		});
		assert.equal(stock.tengu_uchiwa, 1);
		assert.deepEqual(receipts, [messages[count]]);
	});
}
