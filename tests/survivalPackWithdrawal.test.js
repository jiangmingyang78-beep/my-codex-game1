import assert from "node:assert/strict";
import test from "node:test";
import { createPackTransfer } from "@/survival/packTransfer.js";
import { syncPack } from "@/systems/survival/packStorage.ts";

function withdrawal(remaining, saved = []) {
	const stock = { wood: 47 * 99, wool: 99 - remaining, stone: 0 };
	const layout = syncPack(saved, stock, 48, 99);
	let checks = 0;
	layout.entries = () => {
		checks++;
		return Array.prototype.entries.call(layout);
	};
	const chest = { wool: 99, stone: 99 };
	const warnings = [];
	let saves = 0;
	const survival = {
		stock,
		packSlots: layout,
		facilityStates: { 804: { stock: chest } },
		builds: { 804: "jianzhu-0012" },
	};
	const transfer = createPackTransfer({
		getState: () => ({ phase: "pack", survival }),
		getStorageId: () => 804,
		getCraftJob: () => null,
		slotsFor: () => layout,
		changed: () => saves++,
		warn: (msg) => warnings.push(msg),
	});
	return {
		stock,
		chest,
		warnings,
		take: (id) => transfer(id, false),
		checks: () => checks,
		saves: () => saves,
	};
}

test("withdrawal refuses unavailable space without rebuilding a pack for every amount", () => {
	const trial = withdrawal(0);
	trial.take("stone");
	assert.equal(trial.chest.stone, 99);
	assert.equal(trial.stock.stone, 0);
	assert.equal(trial.saves(), 0);
	assert.match(trial.warnings[0], /Pack is full/);
	assert.ok(trial.checks() <= 8, `${trial.checks()} capacity probes`);
});

test("withdrawal still takes the largest amount that fits in a partial stack", () => {
	for (const available of [1, 2, 3, 17, 48, 66, 97, 98, 99]) {
		const trial = withdrawal(available, [null, { id: "wool", count: 1 }]);
		trial.take("wool");
		assert.equal(trial.stock.wool, 99);
		assert.equal(trial.chest.wool, 99 - available || undefined);
		assert.equal(trial.saves(), 1);
		assert.equal(trial.warnings.length, 0);
		assert.ok(trial.checks() <= 8);
		if (available === 99) assert.equal(trial.checks(), 1);
	}
});
