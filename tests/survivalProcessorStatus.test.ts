import assert from "node:assert/strict";
import { test } from "node:test";
import recipes from "@/data/survivalRecipes.json";
import { paintProcessorStatus } from "@/survival/processorStatus.js";
import { facilities, readFacility } from "@/systems/survival/facilities";

test("worn processor promises the unlocked camp repair only where it applies", () => {
	const def = facilities.processor;
	const status = { textContent: "" };
	const deps = {
		$: () => status,
		recipes,
		stockLabels: { charBlock: "Kiln Charcoal" },
	};
	const state = readFacility(def, { hp: 0, stock: { wood: 2 } });
	const getStatus = (cell: string, unlocked: string[]) => {
		const survival = {
			facilityStates: { [cell]: state },
			bundleProgress: { unlocked },
		};
		paintProcessorStatus(deps, survival, cell, def);
		return status.textContent;
	};
	const perk = ["tri_myth_sanctuary"];
	assert.match(
		getStatus("804", perk),
		/Worn out · Repairs at dawn \(\+8 durability\)$/,
	);
	assert.match(getStatus("804", []), /Worn out$/);
	assert.match(
		getStatus("80,80", perk),
		/Worn out · Dawn repairs only work inside camp$/,
	);
	assert.match(getStatus("80,80", []), /Worn out$/);
	state.job = "ready";
	assert.match(getStatus("804", perk), /Output blocked · Use Collect to take the finished batch[.]$/);
	state.job = undefined;
	state.hp = 8;
	assert.match(getStatus("804", perk), /Processing$/);
	assert.deepEqual(state.stock, { wood: 2 });
});

test("idle kiln names only missing wood without changing its buffered items", () => {
	const def = facilities.processor;
	const status = { textContent: "" };
	const cell = "804";
	const deps = {
		$: () => status,
		recipes,
		stockLabels: { charBlock: "Kiln Charcoal", wood: "Wood" },
	};
	const getStatus = (saved: Parameters<typeof readFacility>[1]) => {
		const state = readFacility(def, saved);
		paintProcessorStatus(
			deps,
			{ facilityStates: { [cell]: state } },
			cell,
			def,
		);
		assert.deepEqual(state.stock, saved?.stock ?? {});
		return status.textContent;
	};
	assert.match(getStatus({ stock: {} }), /Waiting · Need Wood ×2$/);
	assert.match(getStatus({ stock: { wood: 1 } }), /Waiting · Need Wood ×1$/);
	assert.match(getStatus({ stock: { wood: 2 } }), /Processing$/);
	assert.match(getStatus({ stock: { wood: 2, charBlock: 99 } }), /Waiting$/);
	assert.match(getStatus({ stock: {}, job: "ready" }), /Output blocked · Use Collect to take the finished batch[.]$/);
});
