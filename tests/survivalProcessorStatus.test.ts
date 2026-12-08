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
	assert.match(getStatus("80,80", perk), /Worn out$/);
	state.job = "ready";
	assert.match(getStatus("804", perk), /Output blocked$/);
	state.job = undefined;
	state.hp = 8;
	assert.match(getStatus("804", perk), /Processing$/);
	assert.deepEqual(state.stock, { wood: 2 });
});
