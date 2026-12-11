import assert from "node:assert/strict";
import { test } from "node:test";
import { drawWinterDial } from "@/game/world/WinterDialArt.ts";

test("The winter dial reuses its sector bitmap and updates the hand every frame", () => {
	const nativePath = globalThis.Path2D;
	const noop = () => {};
	globalThis.Path2D = class {
		moveTo = noop;
		arc = noop;
		closePath = noop;
	};
	let rasters = 0;
	let sectors = 0;
	let hands = 0;
	const blits = [];
	const endpoints = [];
	const canvas = {
		width: 42,
		height: 42,
		ownerDocument: {
			createElement: () => {
				rasters++;
				return { getContext: () => ({ fill: () => sectors++ }) };
			},
		},
		getContext: () => ({
			clearRect: noop,
			drawImage: (face) => blits.push(face),
			beginPath: noop,
			moveTo: noop,
			lineTo: (...at) => endpoints.push(at),
			stroke: () => hands++,
		}),
	};
	const clock = { cycle: 192, duskStart: 106, nightStart: 132 };
	try {
		drawWinterDial(canvas, clock, 10);
		for (let frame = 1; frame <= 24; frame++)
			drawWinterDial(canvas, clock, 10 + frame / 60);
		assert.equal(rasters, 1);
		assert.equal(sectors, 3);
		assert.equal(hands, 25);
		assert.equal(new Set(blits).size, 1);
		assert.notDeepEqual(endpoints[0], endpoints.at(-1));
		drawWinterDial(canvas, { ...clock, duskStart: 108 }, 11);
		canvas.height = 41;
		drawWinterDial(canvas, { ...clock, duskStart: 108 }, 11);
		assert.equal(rasters, 3);
		assert.equal(sectors, 9);
		assert.equal(blits.at(-1).height, 41);
	} finally {
		globalThis.Path2D = nativePath;
	}
});
