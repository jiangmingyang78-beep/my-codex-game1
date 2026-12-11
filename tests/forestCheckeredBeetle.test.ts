import assert from "node:assert/strict";
import { test } from "node:test";
import { freshForest } from "@/features/forestEdge/sim/state";
import { drawCinderstripeCheckeredBeetle } from "@/features/forestEdge/view/cinderstripeCheckeredBeetle";

test("the stump beetle is view-only and moves at most two pixels", () => {
	const state = freshForest();
	const view = (tick: number) => {
		const pixels: [string, number, number][] = [];
		drawCinderstripeCheckeredBeetle(
			(color, x, y) => pixels.push([color, x, y]),
			state,
			tick,
		);
		return pixels;
	};

	state.minute = 720;
	assert.deepEqual(view(0), []);
	state.cuts[0] = state.day;
	assert.deepEqual(view(0), []);
	state.day++;
	const before = JSON.stringify(state);
	const still = view(0);
	assert.ok(still.length > 0);
	assert.deepEqual(
		view(1.5),
		still.map(([color, x, y]) => [color, x + 1, y]),
	);
	assert.deepEqual(
		view(2.5),
		still.map(([color, x, y]) => [color, x + 2, y]),
	);
	assert.deepEqual(view(4.5), still);
	assert.equal(JSON.stringify(state), before);
	for (const minute of [599, 960]) {
		state.minute = minute;
		assert.deepEqual(view(0), []);
	}
	state.minute = 600;
	assert.deepEqual(view(0), still);
	state.saplings[0] = state.day;
	assert.deepEqual(view(0), []);
});
