import assert from "node:assert/strict";
import test from "node:test";
import { buildEternalHud } from "@/systems/eternal/eternalDirector";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { spawnEternalBoss } from "@/systems/eternal/eternalSpawn";
import {
	addTestEnemy,
	createTestRun,
	getTestEternalSystems,
} from "./fixtures/testFactories";

test("The Eternal objective tracks only living arena bosses and preserves the timer", () => {
	const sys = getTestEternalSystems();
	const state = createTestRun({
		systems: sys,
		phase: "night",
		elapsedSec: 150,
	});
	const rt = createEternalRuntime(state);
	assert.match(
		buildEternalHud(state, sys)?.objective ?? "",
		/^Choose your gear/,
	);
	rt.phase = "combat";
	rt.combatElapsedSec = rt.nextBossSec - 10;
	const countdown = "Next boss wave in 00:10";
	addTestEnemy(state, sys, "beacon_keeper", {
		boss: true,
		spawnId: "campaign",
	});
	assert.equal(buildEternalHud(state, sys)?.objective, countdown);
	assert.ok(spawnEternalBoss(state, sys, rt, []));
	const overseer = Object.values(state.enemiesById).find(
		(enemy) => enemy.spawnId === "eternal",
	);
	assert.ok(overseer);
	assert.equal(
		buildEternalHud(state, sys)?.objective,
		`${countdown}. In the arena: Old Mill Overseer.`,
	);
	rt.bossWaveCount = 1;
	assert.ok(spawnEternalBoss(state, sys, rt, []));
	assert.equal(
		buildEternalHud(state, sys)?.objective,
		`${countdown}. In the arena: 2 bosses.`,
	);
	overseer.hp = 0;
	assert.equal(
		buildEternalHud(state, sys)?.objective,
		`${countdown}. In the arena: Summit Pyre Warden.`,
	);
});
