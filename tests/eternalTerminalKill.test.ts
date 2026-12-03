import assert from "node:assert/strict";
import test from "node:test";
import { EVT, makeEvent } from "@/core/events";
import { nextRandom } from "@/core/rng";
import { step } from "@/core/run";
import { stepEternalDirector } from "@/systems/eternal/eternalDirector";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { ETERNAL } from "@/systems/eternal/eternalTypes";
import {
	addTestEnemy,
	createTestRun,
	getTestEternalSystems,
} from "./fixtures/testFactories";

test("Eternal supply draws preserve the weighted result, RNG and ground cap", () => {
	const sys = getTestEternalSystems();
	const seeds: number[] = [];
	for (let seed = 0; seeds.length < 5; seed++) {
		if (nextRandom(seed).value < ETERNAL.supplyDropChance) seeds.push(seed);
	}
	const total = ETERNAL.supplyDrops.reduce((sum, item) => sum + item.weight, 0);
	for (const seed of seeds) {
		const draw = nextRandom(nextRandom(seed).state);
		let end = 0;
		const expected = ETERNAL.supplyDrops.find((item) => {
			end += item.weight;
			return draw.value * total < end;
		})!;
		for (const existing of [0, 1, 8, 39, 40]) {
			const state = createTestRun({ systems: sys, rngState: seed, idCounter: 500 });
			for (let i = 0; i < existing; i++) {
				const id = `old_${i}`;
				state.groundLoot[id] = {
					id, itemId: "wood", count: 1, x: 30, y: 50,
					pickupId: null, refusedNotified: false,
				};
			}
			createEternalRuntime(state);
			stepEternalDirector(state, sys, 0, [makeEvent(EVT.enemyDefeated, 30, 50)]);
			assert.equal(state.rngState, draw.state);
			assert.equal(state.idCounter, 501);
			assert.equal(Object.keys(state.groundLoot).length, Math.min(existing + 1, 40));
			assert.equal(Object.hasOwn(state.groundLoot, "old_0"), existing > 0 && existing < 40);
			assert.deepEqual(state.groundLoot.loot_500, {
				id: "loot_500", itemId: expected.itemId, count: 1, x: 30, y: 50,
				pickupId: null, refusedNotified: false,
			});
		}
	}
});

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
