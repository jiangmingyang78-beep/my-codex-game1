import assert from "node:assert/strict";
import test from "node:test";

const original = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", {
	configurable: true,
	value: {
		createElement: () => ({
			toDataURL: () => "data:image/png;base64,",
			getContext: () => ({
				fillRect() {},
				putImageData() {},
				getImageData: (_x, _y, width, height) => ({
					data: new Uint8ClampedArray(width * height * 4),
				}),
			}),
		}),
	},
});
let createRendererFrameActors;
let createRendererSurvivalActors;
try {
	({ createRendererFrameActors } = await import(
		"@/survival/rendererFrameActors.js"
	));
	({ createRendererSurvivalActors } = await import(
		"@/survival/rendererSurvivalActors.js"
	));
} finally {
	if (original) Object.defineProperty(globalThis, "document", original);
	else Reflect.deleteProperty(globalThis, "document");
}

test("Reused actors keep stable ties, live squash values, and mode-local burn drawing", () => {
	const trace = [];
	const { drawFrameActors } = createRendererFrameActors(
		{
			survivalViews: { drawPickups: () => trace.push("pickups") },
			drawParticles: () => trace.push("particles"),
			drawArrows: () => trace.push("arrows"),
			addGearActors: () => {},
		},
		{
			addSurvivalActors: (actors) =>
				actors.push({ y: 16, draw: () => trace.push("scenery") }),
			squashed: (_x, y, sx, sy, draw) => {
				trace.push([y, sx, sy]);
				draw();
			},
			drawEnemy: () => trace.push("enemy"),
			hero: () => trace.push("hero"),
			rect: () => trace.push("burn"),
			drawEnemyThreats: () => trace.push("threats"),
		},
	);
	const enemy = { x: 7, y: 16, hp: 3, thermal: { burnUntil: 4 } };
	drawFrameActors([], [enemy], "survival", { age: 5 }, { x: 5, y: 16 }, 0);
	assert.deepEqual(trace, [
		[20, 1, 1],
		"enemy",
		"scenery",
		[19, 1, 1],
		"hero",
		"pickups",
		"arrows",
		"threats",
		"particles",
	]);
	trace.length = 0;
	drawFrameActors([], [enemy], "survival", { age: 1 }, { x: 5, y: 16 }, 0);
	assert.ok(trace.includes("burn"));
	trace.length = 0;
	enemy.y = 24;
	enemy.hurtTimer = 1;
	drawFrameActors([], [enemy], "adventure", null, { x: 5, y: 16, sqx: 0.8 }, 0);
	assert.deepEqual(trace, [
		[19, 0.8, 1],
		"hero",
		[28, 1.1, 0.9],
		"enemy",
		"arrows",
		"threats",
		"particles",
	]);
	trace.length = 0;
	drawFrameActors([], [], "adventure", null, { x: 5, y: 18 }, 0);
	assert.deepEqual(trace, [
		[21, 1, 1],
		"hero",
		"arrows",
		"threats",
		"particles",
	]);
});

test("Cultivated actor reuse preserves depth and reads live growth", () => {
	const plant = { tx: 1, ty: 2, stage: 0 };
	const drawn = [];
	const { addSurvivalActors } = createRendererSurvivalActors(
		{
			camp: { x: 0, y: 0 },
			getWell: () => ({ x: 0, y: 0 }),
			getState: () => ({ survival: { animals: [] }, plantRegistry: [plant] }),
			getWildlife: () => [],
			nightGuests: () => [],
			getCritterWork: () => ({}),
			getCampCritters: () => [],
			getCritterGiftBubble: () => null,
		},
		{
			inView: () => true,
			drawCultivatedPlant: (tree, x, y) => drawn.push([tree.stage, x, y]),
			visibleSurvivalCells: () => ({ builds: [] }),
		},
	);
	const actors = [];
	addSurvivalActors(actors);
	const [first] = actors;
	assert.equal(first.y, 40);
	first.draw();
	actors.length = 0;
	plant.stage = 2;
	addSurvivalActors(actors);
	assert.equal(actors[0], first);
	first.draw();
	assert.deepEqual(drawn, [[0, 24, 40], [2, 24, 40]]);
});
