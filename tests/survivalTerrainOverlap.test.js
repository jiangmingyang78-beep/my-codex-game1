import assert from "node:assert/strict";
import test from "node:test";
import { SIZE } from "@/survival/config.js";
import { createStaticTerrainCache } from "@/survival/staticTerrainCache.js";

test("static terrain reuses visible overlap and rebuilds after terrain changes", () => {
	const original = Object.getOwnPropertyDescriptor(globalThis, "document");
	let copies = 0;
	Object.defineProperty(globalThis, "document", {
		configurable: true,
		value: {
			createElement: () => ({
				getContext: () => ({
					clearRect() {},
					save() {},
					restore() {},
					translate() {},
					drawImage(_source, ...args) {
						if (args.length === 8) copies++;
					},
				}),
			}),
		},
	});
	try {
		const state = { seededWorld: {}, survival: { removed: [] } };
		const cache = createStaticTerrainCache();
		let reads = 0;
		function* walk({ x0, y0, x1, y1 }) {
			for (let ty = y0; ty <= y1; ty++) {
				for (let tx = x0; tx <= x1; tx++) {
					reads++;
					if (tx === 3 && ty === 1) continue;
					yield {
						tx,
						ty,
						x: tx * SIZE,
						y: ty * SIZE,
						type: tx === 2 ? 5 : 1,
						edge: { dith: [null, null, null, null] },
					};
				}
			}
		}
		const prepare = (x0, y0) =>
			cache.prepare(
				state,
				{ x0, y0, x1: x0 + 3, y1: y0 + 2 },
				walk,
				() => ({}),
			);
		const before = prepare(0, 0);
		assert.equal(reads, 12);
		assert.equal(prepare(0, 0), before);
		reads = 0;
		const shifted = prepare(1, 1);
		assert.equal(reads, 6);
		assert.equal(copies, 1);
		const list = [];
		for (const old of walk({ x0: 1, y0: 1, x1: 4, y1: 3 })) list.push(old);
		assert.deepEqual(shifted.tiles, list);
		assert.equal(shifted.tiles[0], before.tiles[5]);
		reads = 0;
		state.survival.removed.push("1,1");
		assert.notEqual(prepare(1, 1).tiles[0], shifted.tiles[0]);
		assert.equal(reads, 12);
		assert.equal(copies, 1);
		reads = 0;
		state.seededWorld = {};
		prepare(1, 1);
		assert.equal(reads, 12);
		assert.equal(copies, 1);
	} finally {
		if (original) Object.defineProperty(globalThis, "document", original);
		else Reflect.deleteProperty(globalThis, "document");
	}
});
