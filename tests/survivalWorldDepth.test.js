import assert from "node:assert/strict";
import test from "node:test";
import data from "@/data/survivalParticles.json";
import { createParticleRenderer } from "@/survival/particleRender.js";
import { createSurvivalParticles } from "@/survival/particles.js";
import { createSurvivalDepth } from "@/survival/survivalDepth.js";
import { createTreeSprites } from "@/survival/treeSprites.js";

test("only overlapping foliage is replayed behind a front tree with its original sway", () => {
	const draws = [];
	const ctx = { globalAlpha: 0.8, drawImage: (...args) => draws.push(args) };
	const layers = [{}, {}, {}];
	const { drawTree } = createTreeSprites({
		ctx,
		cached: () => ({ trunk: {}, layers }),
		plainPixelArt: () => ({}),
		getFoliage: () => null,
		windAt: () => 3,
	});
	const depth = createSurvivalDepth({}, {});
	const player = { x: 15, y: 32 };
	const tree = { x: 32, y: 32, tx: 2, ty: 2, biomeId: 1 };
	depth.begin({ mode: "survival", survival: {}, player }, [tree], drawTree);
	drawTree(32, 32, 0, 1, 2, 2);
	const original = draws.splice(0).slice(1);
	depth.drawCanopy(player);
	assert.equal(draws.length, 0);
	depth.drawCanopy({ x: 38, y: 45 });
	assert.equal(draws.length, 0);
	depth.drawCanopy({ x: 27, y: 32 });
	assert.equal(draws.length, 3);
	for (const [i, [image, sx, sy, w, h, x, y, dw, dh]] of draws.entries()) {
		assert.equal(image, layers[i]);
		assert.deepEqual([x - sx, y - sy], original[i].slice(1));
		assert.deepEqual([dw, dh], [w, h]);
		assert.ok(x >= 20 && x + w <= 34 && y >= 19 && y + h <= 29);
		assert.ok(sx >= 0 && sy >= 0 && sx + w <= 32 && sy + h <= 40);
	}
	assert.equal(ctx.globalAlpha, 0.8);
});

test("mixed-ground particles scatter two small frost chips instead of rings", () => {
	const pixels = [];
	const ctx = {};
	const renderer = createParticleRenderer({
		ctx,
		rect: (...p) => pixels.push(p),
	});
	const step = {
		type: data.types.ripple,
		x: 16,
		y: 20,
		z: 0,
		s0: 1,
		life: 0.3,
		dur: 0.6,
		ramp: Array(8).fill("#abcdef"),
	};
	renderer.drawParticles([
		{ ...step, s1: 5 },
		{ ...step, s1: 9 },
	]);
	assert.equal(pixels.length, 4);
	assert.ok(pixels[0][1] < 16 && pixels[2][1] > 16);
	assert.ok(pixels.every(([, , y, w, h]) => y < 20 && w <= 2 && h === 1));
	assert.equal(ctx.globalAlpha, 1);
});

test("grass reacts to feet, foliage impulses and active heat without changing the tuft", () => {
	const fires = [{ x: 24, y: 24, radius: 32 }];
	const depth = createSurvivalDepth({ survivalHeatSources: () => fires }, {});
	const player = { x: 20, y: 21 };
	const tuft = Object.freeze({ x: 18, y: 16, color: "#486642" });
	const sprite = (...args) => args;
	depth.begin({ mode: "survival", survival: {}, player }, []);
	assert.deepEqual(depth.grass(sprite, tuft, 3, 0), [
		tuft.color,
		3,
		true,
		true,
	]);
	fires.length = 0;
	player.x = 100;
	assert.deepEqual(depth.grass(sprite, tuft, 1, 0), [
		tuft.color,
		1,
		false,
		false,
	]);
	assert.deepEqual(depth.grass(sprite, tuft, 0, 2), [
		tuft.color,
		-1,
		true,
		false,
	]);
});

test("live reduced motion pins both frost chips until expiry without restarting them", () => {
	const pixels = [];
	const state = { reducedMotion: false };
	const particles = createSurvivalParticles({
		ctx: {},
		getState: () => state,
		getCamera: () => ({ x: 0, y: 0 }),
		rect: (_color, x, y) => pixels.push([x, y]),
	});
	for (const size of [5, 9]) {
		particles.spawn(
			data.types.ripple,
			16,
			20,
			0,
			0,
			0,
			0,
			0.6,
			"#d8f6f8",
			"#4f8ea6",
			1,
			size,
		);
	}
	function frame(dt) {
		particles.stepParticles(dt);
		particles.drawParticles();
		return pixels.splice(0);
	}
	const moving = frame(0.1);
	state.reducedMotion = true;
	const still = frame(0);
	assert.equal(still.length, 4);
	assert.ok(still[0][0] < 16 && still[2][0] > 16);
	assert.notDeepEqual(still, moving);
	assert.deepEqual(frame(0.2), still);
	state.reducedMotion = false;
	assert.notDeepEqual(frame(0), still);
	state.reducedMotion = true;
	assert.deepEqual(frame(0.31), []);
});
