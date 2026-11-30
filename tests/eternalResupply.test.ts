import assert from "node:assert/strict";
import test from "node:test";
import type { GameEvent } from "@/core/types";
import { stepEternalDirector } from "@/systems/eternal/eternalDirector";
import { toggleEquipment } from "@/systems/eternal/eternalLoadout";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { ETERNAL } from "@/systems/eternal/eternalTypes";
import { createTestRun, getTestEternalSystems } from "./fixtures/testFactories";

test("Eternal resupply cannot exceed the remaining unowned gear", () => {
	const sys = getTestEternalSystems();
	const state = createTestRun({ systems: sys });
	const rt = createEternalRuntime(state);
	rt.phase = "combat";
	rt.nextBossSec = Number.POSITIVE_INFINITY;
	rt.spawnTimerSec = Number.POSITIVE_INFINITY;
	const gear = sys.data.itemList.filter((item) => item.type === "equipment");
	const last = gear[0];
	assert.ok(last);
	for (const item of gear.slice(1)) state.inventory[item.id] = 1;
	const reachResupply = () => {
		rt.combatElapsedSec = rt.nextSupplySec;
		const events: GameEvent[] = [];
		stepEternalDirector(state, sys, 1 / 60, events);
		return events;
	};
	assert.equal(reachResupply().length, 1);
	assert.equal(rt.pendingPicks, 1);
	assert.equal(reachResupply().length, 0);
	assert.equal(rt.pendingPicks, 1);
	assert.equal(toggleEquipment(state, sys, last.id).ok, true);
	assert.equal(state.inventory[last.id], 1);
	assert.equal(rt.pendingPicks, 0);
	assert.equal(reachResupply().length, 0);
	assert.equal(rt.pendingPicks, 0);
	assert.equal(rt.nextSupplySec, ETERNAL.supplyIntervalSec * 4);
});
