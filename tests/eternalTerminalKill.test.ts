import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { step } from "@/core/run";
import { stepEternalDirector } from "@/systems/eternal/eternalDirector";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import {
	addTestEnemy,
	createTestRun,
	getTestEternalSystems,
} from "./fixtures/testFactories";

test("Eternal counts a real final-tick kill without adding post-defeat supply", () => {
	const sys = getTestEternalSystems();
	const state = createTestRun({
		systems: sys,
		hero: {
			hp: 1,
			hunger: 0,
			hungerDamageSec: sys.data.balance.stats.hunger.zeroDamageIntervalSec,
			facingX: 1,
			facingY: 0,
		},
	});
	const rt = createEternalRuntime(state);
	rt.phase = "combat";
	addTestEnemy(state, sys, "snow_weasel", {
		x: state.hero.x + 12,
		y: state.hero.y,
		hp: 1,
	});
	const events = step(
		state,
		{ sec: 1 / 60, input: { attackPressed: true } },
		sys,
	);
	assert.equal(state.status, "dead");
	assert.equal(
		events.filter(({ type }) => type === EVT.enemyDefeated).length,
		1,
	);
	assert.ok(events.some(({ type }) => type === EVT.runEnded));
	const ended = structuredClone(state);
	const eventCount = events.length;
	stepEternalDirector(state, sys, 1 / 60, events);
	assert.equal(rt.kills, 1);
	assert.equal(rt.combatElapsedSec, 0);
	assert.equal(events.length, eventCount);
	assert.deepEqual(structuredClone(state), ended);
});
