import assert from "node:assert/strict";
import { test } from "node:test";
import type { RunSession } from "@/game/session/RunSession";
import { buildResultView } from "@/game/session/resultView";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import {
	createTestRun,
	getTestEternalSystems,
	getTestSystems,
} from "./fixtures/testFactories";

test("Eternal darkness advice names the arena fire and only recommends missing lantern gear", () => {
	const sys = getTestEternalSystems();
	const state = createTestRun({ systems: sys, phase: "night" });
	state.status = "dead";
	createEternalRuntime(state).phase = "combat";
	const session = {
		state,
		sys,
		lastCause: "darkness",
		eternal: true,
	} as RunSession;
	const advice = () => buildResultView(session).advice;
	const refill = "Refill your torch at the arena campfire.";
	assert.equal(
		advice(),
		`Choose an Iron Lantern to slow torch drain. ${refill}`,
	);
	state.inventory.lantern = 1;
	assert.equal(advice(), refill);
	Reflect.deleteProperty(state.inventory, "lantern");
	state.inventory.ember_lantern = 1;
	assert.equal(advice(), refill);
});

test("darkness in Adventure still suggests firelight or a spare Resin Torch", () => {
	const sys = getTestSystems();
	const state = createTestRun({ phase: "night" });
	state.status = "dead";
	const session = {
		state,
		sys,
		lastCause: "darkness",
		eternal: false,
		meta: { notes: [] },
	} as RunSession;
	assert.match(buildResultView(session).advice ?? "", /spare Resin Torch/);
});
