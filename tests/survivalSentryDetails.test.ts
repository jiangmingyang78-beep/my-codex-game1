import assert from "node:assert/strict";
import { test } from "node:test";
import {
	facilities,
	readFacility,
	tickFacilities,
} from "@/systems/survival/facilities";
import { survivalBuildingDetails } from "../src/frontend/src/survival/survivalBuildingDetails.js";

test("Watch Sentry inspection tracks charge and wear without changing firing", () => {
	const cell = "754";
	const def = facilities.sentry;
	assert.equal(def.kind, "defense");
	const state = readFacility(def, { hp: def.wear / 2, progress: 0 });
	const states = { [cell]: state };
	const builds = { [cell]: "sentry" };
	const run = {
		survival: { facilityStates: states },
		plans: { sentry: { name: "Watch Sentry" } },
	};
	const read = (name: string) =>
		survivalBuildingDetails(run, cell, "sentry").rows.find(
			([label]) => label === name,
		)?.[1];
	const hits: number[] = [];
	const enemy = { x: 72 + def.radius, y: 248, hp: 5 };
	const tick = (dt: number, enemies: (typeof enemy)[]) =>
		tickFacilities(
			states,
			builds,
			{},
			{},
			enemies,
			(_, damage) => hits.push(damage),
			dt,
			16,
		);

	assert.equal(read("Status"), "Recharging · 2 s");
	assert.equal(read("Shots before repair"), "1");
	tick(1.25, []);
	assert.equal(read("Status"), "Recharging · 1 s");
	tick(0.75, []);
	assert.equal(read("Status"), "Ready · Waiting for a target");
	tick(0.1, [enemy]);
	assert.deepEqual(hits, [def.damage]);
	assert.equal(state.progress, 0);
	assert.equal(read("Status"), "Worn out · Cannot fire");
	assert.equal(read("Shots before repair"), "0");
	tick(10, [enemy]);
	assert.deepEqual(hits, [def.damage]);
});
