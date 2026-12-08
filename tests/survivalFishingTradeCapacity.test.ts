import assert from "node:assert/strict";
import test from "node:test";
import { createFishingExchange } from "@/survival/fishingExchange.js";
import loot from "@/data/iceFishingLoot.json";

function exchangeWith(woodStacks: number, watches = 1) {
	const stock = {
		wood: woodStacks * 99,
		oldPocketWatch: watches,
		copper: 0,
		quartz: 0,
	};
	const notice = {
		textContent: "",
		querySelector: () => null,
		focus: () => {},
	};
	let saves = 0;
	const exchange = createFishingExchange({
		$: () => notice,
		getState: () => ({ phase: "pack", survival: { stock, packSlots: [] } }),
		iceFishingLoot: loot,
		stockLabels: { oldPocketWatch: "Old Pocket Watch" },
		costLabel: () => "Copper Ore and Quartz",
		writeSave: () => {
			saves++;
			return true;
		},
		canReachCell: () => true,
		getSurvivalCamp: () => ({ x: 5, y: 16 }),
		sound: () => {},
		survivalHud: () => {},
		paintPack: () => {},
	});
	exchange("oldPocketWatch");
	return { stock, notice: notice.textContent, saves };
}

test("A fishing trade checks the net pack after giving up the last watch", () => {
	const full = exchangeWith(47);
	assert.equal(full.notice, "Make room in your pack for the trade rewards.");
	assert.equal(full.saves, 0);
	assert.deepEqual(full.stock, {
		wood: 47 * 99,
		oldPocketWatch: 1,
		copper: 0,
		quartz: 0,
	});
	const room = exchangeWith(46);
	assert.equal(room.saves, 1);
	assert.deepEqual(room.stock, {
		wood: 46 * 99,
		oldPocketWatch: 0,
		copper: 1,
		quartz: 1,
	});
	const existingOverflow = exchangeWith(48, 2);
	assert.equal(existingOverflow.saves, 0);
	assert.deepEqual(existingOverflow.stock, {
		wood: 48 * 99,
		oldPocketWatch: 2,
		copper: 0,
		quartz: 0,
	});
});
