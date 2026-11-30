import assert from "node:assert/strict";
import test from "node:test";
import { createFarmPointer } from "@/survival/farmPointer.js";
import { bindInputPointer } from "@/survival/inputPointer.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes.ts";

test("touching empty ground with building material queues build without changing other taps", () => {
	const cell = { x: 2, y: 2 };
	const id = survivalCellKey(cell.x, cell.y);
	const builds = {};
	const plots = {};
	const state = {
		mode: "survival",
		phase: "play",
		tick: 0,
		survival: { builds, plots },
	};
	const canvas = new Map();
	const window = new Map();
	const selection = [];
	let press = null;
	let tile = 1;
	let material = "wood";
	let feature = false;
	let buffered = false;
	const noop = () => {};
	const getState = () => state;
	const heldTool = () => "hand";
	const { tappedTerrainAction } = createFarmPointer(
		{
			getState,
			heldTool,
			terrainTile: () => tile,
			heldMaterial: () => material,
			iceFishingSpotAt: () => null,
		},
		{},
		{ featureAt: () => feature },
	);
	const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
	Object.defineProperty(globalThis, "window", {
		configurable: true,
		value: { addEventListener: (type, handler) => window.set(type, handler) },
	});
	try {
		bindInputPointer({
			canvas: {
				addEventListener: (type, handler) => canvas.set(type, handler),
			},
			getState,
			heldTool,
			canvasTile: () => cell,
			tappedTerrainAction,
			getCraftJob: () => null,
			getPointerPress: () => press,
			setPointerPress: (next) => {
				press = next;
			},
			setMousePosition: noop,
			setPointerSelection: (target, action) =>
				selection.push({ target, action }),
			setInteractionBuffered: (next) => {
				buffered = next;
			},
			writeSave: noop,
			refreshCrossModeUnlocks: noop,
			unlockAudio: noop,
		});
	} finally {
		if (previousWindow)
			Object.defineProperty(globalThis, "window", previousWindow);
		else Reflect.deleteProperty(globalThis, "window");
	}

	function tap(expected, pointerType = "touch") {
		const event = {
			pointerType,
			pointerId: 1,
			button: 0,
			clientX: 10,
			clientY: 20,
		};
		buffered = false;
		canvas.get("pointerdown")(event);
		window.get("pointerup")(event);
		assert.equal(press, null);
		assert.equal(buffered, true);
		assert.deepEqual(selection.splice(0), [{ target: cell, action: expected }]);
	}

	tap("build");
	tile = 5;
	tap("hand");
	tile = 1;
	builds[id] = "wall";
	tap("hand");
	Reflect.deleteProperty(builds, id);
	plots[id] = { crop: null };
	tap("hand");
	Reflect.deleteProperty(plots, id);
	feature = true;
	tap("hand");
	feature = false;
	tap("hand", "mouse");
	material = null;
	tap("hand");
});
