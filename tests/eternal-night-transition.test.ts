import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import {
	initEternalRun,
	skipEternalPrep,
	stepEternalDirector,
} from "@/systems/eternal/eternalDirector";
import { getEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { ETERNAL } from "@/systems/eternal/eternalRuntime";
import { createTestRun, getTestEternalSystems } from "./fixtures/testFactories";

for (const automatic of [false, true]) {
	test(`Eternal moves from day to night once via ${automatic ? "timer" : "skip"}`, () => {
		const sys = getTestEternalSystems();
		const state = createTestRun({ systems: sys });
		initEternalRun(state, sys);
		const runtime = getEternalRuntime(state);
		assert.ok(runtime);
		assert.equal(state.phase, "day");
		assert.equal(runtime.prepRemainingSec, ETERNAL.prepSec);

		const events: GameEvent[] = [];
		if (automatic) runtime.prepRemainingSec = 1 / 120;
		else skipEternalPrep(state);
		stepEternalDirector(state, sys, 1 / 60, events);
		assert.equal(state.phase, "night");
		assert.equal(runtime.phase, "combat");
		assert.equal(runtime.combatElapsedSec, 0);
		assert.equal(runtime.nextBossSec, ETERNAL.firstBossSec);
		stepEternalDirector(state, sys, 1 / 60, events);
		assert.ok(runtime.combatElapsedSec > 0);
		assert.equal(
			events.filter(
				(event) =>
					event.type === EVT.notice &&
					event.payload.message === "Night has fallen. Survive the waves.",
			).length,
			1,
		);
	});
}
