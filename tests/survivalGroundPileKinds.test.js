import assert from "node:assert/strict";
import { test } from "node:test";
import { createCampCritterSite } from "@/survival/campCritterSite.js";
import { groundPileItemKinds } from "@/survival/groundPileKinds.js";

const formerDocument = globalThis.document;
const noop = () => {};
const ctx = new Proxy(
	{
		getImageData: (_x, _y, width, height) => ({
			data: new Uint8ClampedArray(width * height * 4),
		}),
	},
	{ get: (target, field) => target[field] ?? noop },
);
globalThis.document = {
	createElement: () => ({
		width: 16,
		height: 16,
		getContext: () => ctx,
		toDataURL: () => "data:,",
	}),
};
const { createRendererGroundItems } = await import(
	"@/survival/rendererGroundItems.js"
);
const { createEcologyGroundItems } = await import(
	"@/survival/ecologyGroundItems.js"
);
globalThis.document = formerDocument;

test("Ground art keys stay cached until real drop or helper actions change the kinds", () => {
	const id = "804";
	const items = { wood: 1 };
	let reads = 0;
	const stack = new Proxy(items, {
		ownKeys(target) {
			reads++;
			return Reflect.ownKeys(target);
		},
	});
	const pile = { items: stack, landsAt: 0 };
	const survival = { age: 10, groundItems: { [id]: pile } };
	const world = { survival, tick: 0 };
	const getState = () => world;
	const artist = [];
	const at = { x: 72, y: 264 };
	const deps = { getState, clearVisibleCells: noop };
	const { dropGroundItems } = createEcologyGroundItems(deps, {});
	const { critterWorkActions } = createCampCritterSite(deps);
	const painter = createRendererGroundItems(
		{ ctx: {}, getState, getDropMotion: () => new WeakMap() },
		{
			visibleSurvivalCells: () => ({ piles: [[id, pile]] }),
			inView: () => true,
			rect: noop,
			sprite: (art) => artist.push(art),
		},
	);
	painter.drawGroundItems();
	const warm = reads;
	const initial = artist[0];
	for (let frame = 0; frame < 24; frame++) painter.drawGroundItems();
	assert.equal(reads - warm, 0);
	assert.equal(new Set(artist).size, 1);

	dropGroundItems(at, { wood: 1 });
	painter.drawGroundItems();
	assert.equal(reads, warm);
	dropGroundItems(at, { berry: 1 });
	painter.drawGroundItems();
	assert.deepEqual(groundPileItemKinds(stack), ["wood", "berry"]);
	assert.equal(artist.at(-2), initial);
	assert.notEqual(artist.at(-1), initial);

	survival.age++;
	assert.equal(critterWorkActions.take({ id }, "wood"), true);
	assert.equal(critterWorkActions.take({ id }, "wood"), true);
	painter.drawGroundItems();
	assert.deepEqual(groundPileItemKinds(stack), ["berry"]);
	assert.notEqual(artist.at(-1), initial);
	assert.equal(critterWorkActions.take({ id }, "berry"), true);
	assert.equal(survival.groundItems[id], undefined);
});
