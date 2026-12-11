import assert from "node:assert/strict";
import { test } from "node:test";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance, freshForest } from "@/features/forestEdge/sim/state";
import { drawFrostgiltJumpingSpider } from "@/features/forestEdge/view/frostgiltJumpingSpider";

test("rock spider is view-only at midday and disappears at dusk", () => {
	const state = freshForest();
	const draw = (time: number) => {
		const pixels: unknown[] = [];
		drawFrostgiltJumpingSpider(
			(color, x, y) => pixels.push({ color, x, y }),
			state,
			time,
		);
		return pixels;
	};
	state.minute = 659;
	assert.deepEqual(draw(0), []);
	state.minute = 660;
	const snapshot = JSON.stringify(state);
	const rest = draw(0);
	assert.ok(rest.length > 0);
	assert.notDeepEqual(draw(2.25), rest);
	assert.notDeepEqual(draw(3), rest);
	assert.deepEqual(draw(7), rest);
	assert.equal(JSON.stringify(state), snapshot);
	state.minute = 900;
	assert.deepEqual(draw(0), []);
	advance(state, balance.dusk - state.minute);
	assert.ok(state.night);
	assert.deepEqual(draw(0), []);
});
