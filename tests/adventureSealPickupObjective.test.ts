import assert from "node:assert/strict";
import test from "node:test";
import { objectiveLine } from "@/game/session/objective";
import { BEACON_SEAL_IDS } from "@/systems/world/dawn";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Adventure objectives track canonical ground seals before redirecting the hero", () => {
	const sys = getTestSystems();
	const [mill, summit] = BEACON_SEAL_IDS;
	const state = createTestRun({ campLevel: 3 });
	state.changesByObjectId.old_mill_gate = { opened: true };
	assert.match(objectiveLine(state, sys), /forge an Iron Spear/);

	const seal = (id: string) => ({
		id,
		pickupId: id,
		itemId: "ember_seal",
		count: 1,
		x: 1200,
		y: 408,
		refusedNotified: false,
	});
	state.groundLoot[mill] = seal(mill);
	assert.match(
		objectiveLine(state, sys),
		/Overseer's dropped Ember Seal.*0\/2/,
	);

	Reflect.deleteProperty(state.groundLoot, mill);
	state.seals.push(mill);
	assert.match(objectiveLine(state, sys), /defeat the Summit Pyre Warden/);

	state.groundLoot[summit] = seal(summit);
	assert.match(objectiveLine(state, sys), /Warden's dropped Ember Seal.*1\/2/);

	Reflect.deleteProperty(state.groundLoot, summit);
	state.seals.push(summit);
	assert.match(objectiveLine(state, sys), /light the beacon.*2\/2/);
});
