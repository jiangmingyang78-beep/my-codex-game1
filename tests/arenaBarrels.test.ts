import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { step } from "@/core/run";
import type { GameEvent } from "@/core/types";
import { JuiceBus } from "@/game/feedback/juiceBus";
import { presentEvents } from "@/game/session/eventFeedback";
import { heroAttack } from "@/systems/combat/heroAttack";
import { burstRiposteElements } from "@/systems/combat/riposteElements";
import { OIL_BLAST, detonateOilBarrel } from "@/systems/world/arenaBarrels";
import { evaluateRegionModifiers } from "@/systems/world/regionModifiers";
import { runTerrain } from "@/systems/world/runTerrain";
import { TILE, type WorldObject } from "@/systems/world/worldTypes";
import {
	addTestEnemy,
	createTestRun,
	getTestSystems,
} from "./fixtures/testFactories";

function field(chain = false) {
	const base = getTestSystems();
	const size = base.world.tileSize;
	const w = base.world.widthTiles;
	const tx = 50;
	const ty = 25;
	const makeBarrel = (id: string, x: number): WorldObject => ({
		id,
		kind: "oil_barrel",
		regionId: "camp_edge",
		x: (x + 0.5) * size,
		y: (ty + 0.5) * size,
	});
	const barrel = makeBarrel("oil-first", tx);
	const second = makeBarrel("oil-second", tx + 1);
	const far = makeBarrel("oil-far", tx + 4);
	const objectList = chain ? [barrel, second, far] : [barrel];
	const tiles = new Uint8Array(base.world.tiles.length).fill(TILE.snow);
	const ice = ty * w + tx + 1;
	tiles[ice] = TILE.ice;
	const world = {
		...base.world,
		tiles,
		objectList,
		objects: new Map(objectList.map((o) => [o.id, o])),
	};
	const sys = { ...base, world };
	const state = createTestRun({
		systems: sys,
		enemiesById: {},
		hero: { x: barrel.x - size, y: barrel.y, facingX: 1, facingY: 0 },
	});
	const events: GameEvent[] = [];
	return { state, sys, barrel, second, far, tx, ty, ice, size, events };
}

test("one barrel converts the complete 3×3, extinguishes its light, and drives damage and knockback", () => {
	const { state, sys, barrel, tx, ty, size, events } = field();
	const terrain = runTerrain(state, sys);
	assert.ok(state.elements.ignite(tx, ty, terrain, events));
	assert.ok(state.elements.ignite(tx + 1, ty, terrain, events));
	const enemy = addTestEnemy(state, sys, "ash_wolf", {
		hp: 20,
		x: barrel.x + size,
		y: barrel.y,
	});
	const outside = addTestEnemy(state, sys, "ash_wolf", {
		hp: 20,
		x: barrel.x + size * 2,
		y: barrel.y,
	});
	assert.ok(detonateOilBarrel(state, sys, barrel, events));
	assert.equal(detonateOilBarrel(state, sys, barrel, events), false);
	for (let y = ty - 1; y <= ty + 1; y++) {
		for (let x = tx - 1; x <= tx + 1; x++) {
			const ice = x === tx + 1 && y === ty;
			assert.equal(
				state.elements.surfaceAt(x, y, ice),
				ice ? "water" : "scorched",
			);
			assert.equal(state.elements.at(x, y)?.burning, 0);
		}
	}
	assert.equal([...state.elements.lights].length, 0);
	assert.equal(state.elements.size, 9);
	assert.equal(state.elements.surfaceAt(tx + 2, ty, false), undefined);
	assert.equal(enemy.hp, 20 - OIL_BLAST.damage);
	assert.equal(enemy.knockbackVx, OIL_BLAST.knockbackSpeed);
	assert.equal(enemy.knockbackTimer, OIL_BLAST.knockbackSec);
	assert.equal(outside.hp, 20);
	assert.equal(events.filter((e) => e.type === EVT.arenaBlast).length, 1);
});

test("a player's swing starts a chain once and each barrel applies its own 3×3", () => {
	const { state, sys, barrel, second, far, tx, ty, events } = field(true);
	assert.ok(heroAttack(state, sys, events));
	assert.deepEqual(state.changesByObjectId[barrel.id], { opened: true });
	assert.deepEqual(state.changesByObjectId[second.id], { opened: true });
	assert.equal(state.changesByObjectId[far.id], undefined);
	assert.deepEqual(
		events
			.filter((e) => e.type === EVT.arenaBlast)
			.map((e) => e.payload.objectId),
		[barrel.id, second.id],
	);
	assert.equal(events.filter((e) => e.type === EVT.saveDue).length, 1);
	assert.equal(state.elements.surfaceAt(tx + 2, ty, false), "scorched");
	assert.equal(state.elements.surfaceAt(tx + 3, ty, false), undefined);
});

test("Flare ignites nearby oil and the frozen crossing loses its slide when melted", () => {
	const { state, sys, barrel, ice, size } = field();
	sys.world.arena = { seed: 42, ice: new Set([ice]), pillars: new Set() };
	state.arenaSeed = 42;
	state.hero.x = barrel.x + size;
	state.hero.y = barrel.y;
	assert.ok(evaluateRegionModifiers(state, sys).slipperyDrag);
	const events = step(
		state,
		{ sec: 0.05, input: { torchStancePressed: "flare" } },
		sys,
	);
	assert.ok(events.some((e) => e.type === EVT.arenaBlast));
	assert.equal(evaluateRegionModifiers(state, sys).slipperyDrag, null);
});

test("scorched Riposte ignites oil, and the feedback bus plays Flare and blast shake", () => {
	const { state, sys, barrel, tx, ty, events } = field();
	state.elements.scorch(tx - 1, ty, 4, runTerrain(state, sys), events);
	assert.deepEqual(burstRiposteElements(state, sys, events), ["scorched"]);
	assert.equal(state.changesByObjectId[barrel.id]?.opened, true);
	const sounds: string[] = [];
	const impacts: number[] = [];
	const particles: string[] = [];
	const juice = new JuiceBus(
		{ triggerImpact: (_ms, shake) => impacts.push(shake.intensity) },
		(event) => particles.push(event.type),
		(name) => sounds.push(name),
	);
	presentEvents(events, sys, juice);
	assert.deepEqual(sounds, ["torchFlare"]);
	assert.ok(impacts[0] > 0);
	assert.deepEqual(particles, [EVT.campEmber]);
});
