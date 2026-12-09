import assert from "node:assert/strict";
import test from "node:test";
import { interactFolklore } from "@/survival/folkloreRuntime";
import { mythEncounterRoll } from "@/systems/myth/mythEncounters";
import { mythClaimedToday, readMythState } from "@/systems/myth/mythState";

function runEncounter(campVisit: boolean, dive: boolean, saved: boolean) {
	const camp = { x: 5, y: 16 };
	const cell = campVisit ? camp : { x: 35, y: 39 };
	const day = campVisit ? 1 : 4;
	const seed = campVisit
		? Array.from({ length: 256 }, (_, candidate) => candidate + 1).find(
				(candidate) => mythEncounterRoll(candidate, day, cell.x, cell.y) < 0.35,
			)
		: 52;
	assert.ok(seed);
	const survival = {
		generationVersion: 6,
		seed,
		fuel: campVisit ? 20 : 0,
		stock: { wheat: 0, driedHerb: 0 },
		myth: readMythState(),
		survivalCondition: { temperature: 70, sanity: 70 },
	};
	const keys = new Set(dive ? ["shift"] : []);
	const drops: object[] = [];
	const messages: string[] = [];
	let saves = 0;
	const deps = {
		getState: () => ({
			survival,
			dailyClock: { day, duskStart: 120, nightStart: 145 },
			dayTime: campVisit ? 160 : 20,
			keys,
			weatherMods: { blizzard: false },
		}),
		getSurvivalCamp: () => camp,
		isSurvivalNearWater: () => !campVisit,
		dropGroundItems: (_at: unknown, loot: object) => drops.push(loot),
		survivalHud: () => {},
		writeSave: () => {
			saves++;
			return saved;
		},
	};
	const links = {
		sameTile: (a: typeof cell, b: typeof cell) => a.x === b.x && a.y === b.y,
		say: (message: string) => messages.push(message),
	};
	const visit = () => interactFolklore(deps, links, cell, cell);
	return { visit, day, survival, drops, messages, writeCount: () => saves };
}

for (const dive of [false, true]) {
	test(`an unsaved Milk Pool ${dive ? "dive" : "shallows claim"} is reported once`, () => {
		const r = runEncounter(false, dive, false);
		assert.equal(r.visit(), true);
		assert.equal(r.visit(), false);
		assert.equal(r.writeCount(), 1);
		assert.equal(r.messages.length, 1);
		assert.match(r.messages[0], /save again before leaving/);
		assert.deepEqual(r.drops, [
			dive ? { soma_dew: 1, ember_dust: 1 } : { glowIcefish: 1, water: 1 },
		]);
		assert.deepEqual(
			r.survival.survivalCondition,
			dive ? { temperature: 55, sanity: 60 } : { temperature: 70, sanity: 70 },
		);
		assert.ok(mythClaimedToday(r.survival.myth, r.day, "samudra_pool"));
	});
}

test("a successful save and an unpaid Agni prompt keep their ordinary messages", () => {
	const saved = runEncounter(false, true, true);
	assert.equal(saved.visit(), true);
	assert.doesNotMatch(saved.messages[0], /save again before leaving/);
	const agni = runEncounter(true, false, false);
	assert.equal(agni.visit(), true);
	assert.equal(agni.writeCount(), 1);
	assert.deepEqual(agni.drops, []);
	assert.ok(!mythClaimedToday(agni.survival.myth, agni.day, "agni_flicker"));
	assert.deepEqual(agni.messages, [
		"Offer a dried herb pouch or wheat to the blue flame.",
	]);
});
