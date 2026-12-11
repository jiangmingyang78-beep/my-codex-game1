import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { freshForest } from "@/features/forestEdge/sim/state";
import { makeWaterDetails } from "@/features/forestEdge/view/waterArt";

test("Backbay cached flecks match all original ordered pixel rectangles", () => {
	const hash = createHash("sha256");
	const draw = makeWaterDetails((...rect) => hash.update(JSON.stringify(rect)));
	for (const shape of ["gather", "split"] as const) {
		for (let load = 0; load <= 6; load++) {
			const state = freshForest();
			state.day = 9;
			state.minute = 500;
			state.water.bay.shape = shape;
			state.water.bay.load = load;
			state.water.bay.laid = 7;
			state.water.chamber.known = load % 2 === 0;
			for (const gathered of [false, true]) {
				state.water.bay.gathered = {
					main: gathered,
					west: gathered,
					east: gathered,
				};
				for (const tick of [0, 0.125, 0.25]) draw(state, tick);
			}
		}
	}
	assert.equal(
		hash.digest("hex"),
		"4e94aa6970c852b3087dcd3763a97e0d082030d0832a4807c9180f2da97cf099",
	);
});

test("A full Backbay pile does not re-hash placement on later animation frames", () => {
	const state = freshForest();
	state.day = 9;
	state.minute = 500;
	state.water.bay.laid = 7;
	state.water.bay.load = 6;
	const draw = makeWaterDetails(() => {});
	draw(state, 0);
	const original = Math.imul;
	let calls = 0;
	Math.imul = (a, b) => {
		calls++;
		return original(a, b);
	};
	try {
		for (let step = 0; step < 24; step++) draw(state, step / 8);
	} finally {
		Math.imul = original;
	}
	assert.equal(calls, 0);
});
