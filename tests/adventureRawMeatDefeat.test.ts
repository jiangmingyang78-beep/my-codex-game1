import assert from "node:assert/strict";
import { test } from "node:test";
import { EVT } from "@/core/events";
import { defeatGuidance } from "@/game/session/defeatGuidance";
import { consumeItem } from "@/systems/inventory";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("only a Raw Meat use that takes the last Health carries a defeat cause", () => {
	const sys = getTestSystems();
	for (const hp of [0, 1, 2]) {
		const state = createTestRun();
		state.hero.hp = hp;
		state.hero.hunger = 30;
		state.inventory.raw_meat = 1;
		const result = consumeItem(state, sys, "raw_meat");
		assert.equal(result.ok, true);
		assert.equal(state.hero.hp, Math.max(0, hp - 1));
		assert.equal(state.hero.hunger, 38);
		assert.equal(state.inventory.raw_meat ?? 0, 0);
		const used = result.events.find((event) => event.type === EVT.itemUsed);
		assert.deepEqual(
			used?.payload,
			hp === 1
				? { itemId: "raw_meat", hp: 0, cause: "item:raw_meat" }
				: { itemId: "raw_meat" },
		);
		assert.ok(result.events.every((event) => event.type !== EVT.hit));
	}
	assert.match(
		defeatGuidance("dead", "item:raw_meat").advice ?? "",
		/main campfire/,
	);
});
