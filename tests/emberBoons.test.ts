import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { dataFiles } from "@/core/gameData";
import { validateGameData } from "@/core/dataValidator";
import { createRng } from "@/core/rng";
import { step } from "@/core/run";
import { exportRunSave, importRunSave, loadRun, saveRun } from "@/core/save";
import type { GameEvent } from "@/core/types";
import { chooseAdventureBoon } from "@/systems/combat/adventureBoonRewards";
import {
	boonRank,
	createEmberBoonState,
	drawEmberBoons,
	queueBoonOffer,
	selectEmberBoon,
} from "@/systems/combat/emberBoons";
import { PLAYER } from "@/systems/combat/ecology";
import { currentWeapon, heroAttack } from "@/systems/combat/heroAttack";
import { defeatEnemy } from "@/systems/combat/loot";
import {
	RIPOSTE_BURST,
	burstRiposteElements,
} from "@/systems/combat/riposteElements";
import { TENSION_PEAK_SPAWN } from "@/systems/combat/tensionDirector";
import { hitEnemy } from "@/systems/EnemyManager";
import { tickBuffs } from "@/systems/buffs";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { runTerrain } from "@/systems/world/runTerrain";
import {
	TORCH_FLARE,
	toggleTorchStance,
	torchStance,
} from "@/systems/world/torchStance";
import { TILE } from "@/systems/world/worldTypes";
import {
	addTestEnemy,
	createMemoryStorage,
	createTestRun,
	getTestSystems,
} from "./fixtures/testFactories";

function field() {
	const base = getTestSystems();
	const size = base.world.tileSize;
	const world = {
		...base.world,
		objectList: [],
		getTileMeta: undefined,
		tiles: new Uint8Array(base.world.tiles.length).fill(TILE.path),
	};
	const sys = { ...base, world };
	const tx = 50;
	const ty = 25;
	const state = createTestRun({
		systems: sys,
		enemiesById: {},
		hero: {
			x: (tx + 0.5) * size,
			y: (ty + 0.5) * size,
			facingX: 1,
			facingY: 0,
			light: 40,
		},
	});
	const progress = createEmberBoonState(state.seed);
	state.emberBoons = progress;
	const events: GameEvent[] = [];
	return { state, sys, progress, events, tx, ty, size };
}

test("weighted drafts are deterministic and contain three different cards", () => {
	const catalog = getTestSystems().data.emberBoons;
	assert.equal(catalog.size, 9);
	for (let seed = 0; seed < 100; seed++) {
		const draw = () =>
			drawEmberBoons(catalog.values(), createRng(seed)).map((card) => card.id);
		const result = draw();
		assert.equal(new Set(result).size, 3);
		assert.deepEqual(draw(), result);
	}
	const rare = catalog.get("cinder_stride")!;
	const common = catalog.get("long_flame")!;
	assert.equal(drawEmberBoons([rare, common], () => 0.32)[0], rare);
	assert.equal(drawEmberBoons([rare, common], () => 0.34)[0], common);

	const progress = createEmberBoonState(42);
	const offer = queueBoonOffer(progress, catalog, "peak");
	assert.equal(selectEmberBoon(progress, "unknown"), false);
	assert.equal(selectEmberBoon(progress, offer.ids[0]), true);
	assert.equal(selectEmberBoon(progress, offer.ids[0]), false);
	assert.equal(boonRank(progress, offer.ids[0]), 1);
});

test("the boon schema rejects unknown fields, invalid rarity and duplicate IDs", () => {
	const files = structuredClone(dataFiles);
	const [first, second] = files.emberBoons.boons;
	first.rarity = "invalid";
	assert.throws(
		() => validateGameData(files),
		/emberBoons.json.boons\[0\].rarity/,
	);
	first.rarity = "rare";
	Object.assign(first.modifiers, { unknown: 1 });
	assert.throws(() => validateGameData(files), /modifiers.unknown/);
	Reflect.deleteProperty(first.modifiers, "unknown");
	second.id = first.id;
	assert.throws(() => validateGameData(files), /duplicate id cinder_stride/);
});

test("Flare ranks stack in the actual movement and stance and leave a reloadable scorched trail", () => {
	const { state, sys, progress, tx, ty, size } = field();
	const base = field().state;
	state.hero.x = base.hero.x = (tx + 1) * size - 1;
	const before = base.hero.x;
	progress.ranks = { cinder_stride: 3, long_flame: 2 };
	const request = {
		sec: 0.05,
		input: { moveX: 1, torchStancePressed: "flare" as const },
	};
	step(base, request, sys);
	step(state, request, sys);
	assert.ok(
		Math.abs((state.hero.x - before) / (base.hero.x - before) - 2.05) < 1e-9,
	);
	assert.equal(
		torchStance(state).remainingSec,
		TORCH_FLARE.durationSec + 3 - 0.05,
	);
	assert.equal(state.elements.surfaceAt(tx, ty, false), "scorched");
	assert.equal(state.elements.at(tx, ty)?.scorched, 12);
	const storage = createMemoryStorage();
	assert.equal(saveRun(storage, state, sys).ok, true);
	assert.equal(
		loadRun(storage, sys).snapshot?.elements.at(tx, ty)?.scorched,
		12,
	);
	assert.equal(base.elements.at(tx, ty), undefined);
});

test("Dim grants a critical hit only for the first successful unseen backstab per activation", () => {
	const { state, sys, progress, events } = field();
	progress.ranks = { quiet_knife: 2 };
	const enemy = addTestEnemy(state, sys, "ash_wolf", {
		hp: 30,
		x: state.hero.x + 12,
		dirX: 1,
		dirY: 0,
		targetId: PLAYER,
	});
	const damage = currentWeapon(state, sys).damage;
	toggleTorchStance(state, "dim", events, sys);
	heroAttack(state, sys, events);
	assert.equal(enemy.hp, 30 - damage);
	assert.equal(state.hero.light, 40);
	enemy.targetId = enemy.threatId = undefined;
	state.hero.attackCooldownSec = 0;
	heroAttack(state, sys, events);
	assert.equal(enemy.hp, 30 - 4 * damage);
	assert.equal(state.hero.light, 48);
	enemy.targetId = enemy.threatId = undefined;
	state.hero.attackCooldownSec = 0;
	heroAttack(state, sys, events);
	assert.equal(enemy.hp, 30 - 5 * damage);
	assert.equal(state.hero.light, 48);
});

test("Ice radius and scorched force stack separately in a mixed Riposte", () => {
	const { state, sys, progress, events, tx, ty, size } = field();
	progress.ranks = { glacier_break: 2, blast_furnace: 2 };
	sys.world.tiles[ty * sys.world.widthTiles + tx + 3] = TILE.ice;
	state.elements.scorch(tx, ty, 4, runTerrain(state, sys), events);
	const spawn = (tiles: number) =>
		addTestEnemy(state, sys, "ash_wolf", {
			hp: 30,
			x: state.hero.x + size * tiles,
		});
	const near = spawn(1);
	const onEdge = spawn(4);
	const outside = spawn(4.1);
	assert.deepEqual(burstRiposteElements(state, sys, events), [
		"scorched",
		"ice",
	]);
	assert.equal(state.elements.surfaceAt(tx + 3, ty, true), "water");
	assert.equal(near.hp, 30 - RIPOSTE_BURST.ice.damage);
	assert.equal(near.knockbackVx, RIPOSTE_BURST.scorched.knockbackSpeed * 3);
	assert.equal(near.thermal?.burnUntil, RIPOSTE_BURST.scorched.burnSec + 4);
	assert.equal(onEdge.hp, 30 - RIPOSTE_BURST.ice.damage);
	assert.ok(onEdge.knockbackVx! < RIPOSTE_BURST.scorched.knockbackSpeed);
	assert.equal(onEdge.thermal?.burnUntil, 0);
	assert.equal(outside.hp, 30);
	assert.deepEqual(
		events.filter((event) => event.type === EVT.iceImpact).map(({ x, y }) => [x, y]),
		[[near.x, near.y], [onEdge.x, onEdge.y]],
	);
});

test("elite and peak rewards freeze the next step, deduplicate a shared trigger and persist the queue", () => {
	const { state, sys, progress, events } = field();
	progress.ranks = { victors_stoke: 2 };
	const baseline = currentWeapon(state, sys).cooldownSec;
	const ambient = addTestEnemy(state, sys, "ice_ram", { nightRound: 1 });
	hitEnemy(state, sys, ambient, ambient.hp, events, "other_enemy");
	assert.equal(progress.offers.length, 0);
	const elite = addTestEnemy(state, sys, "frozen_guard", {
		spawnId: TENSION_PEAK_SPAWN,
		nightRound: 1,
	});
	state.tension = { phase: "peak", value: 1, timerSec: 0, peakIds: [elite.id] };
	defeatEnemy(state, sys, elite, events);
	defeatEnemy(state, sys, elite, events);
	assert.equal(state.tension.phase, "relief");
	assert.equal(progress.offers.length, 1);
	assert.equal(progress.offers[0].source, "peak");
	assert.equal(
		events.filter((event) => event.type === EVT.boonOffered).length,
		1,
	);
	assert.equal(state.hero.light, 60);
	assert.equal(currentWeapon(state, sys).cooldownSec, baseline / 1.5);

	defeatEnemy(
		state,
		sys,
		addTestEnemy(state, sys, "ice_ram", { nightRound: 1 }),
		events,
	);
	assert.equal(progress.offers.length, 2);
	assert.equal(progress.offers[1].source, "elite");
	const before = state.elapsedSec;
	assert.deepEqual(step(state, { sec: 0.05 }, sys), []);
	assert.equal(state.elapsedSec, before);

	const storage = createMemoryStorage();
	assert.equal(saveRun(storage, state, sys).ok, true);
	const exported = exportRunSave(storage, sys);
	assert.equal(typeof exported, "string");
	assert.equal(importRunSave(storage, exported as string, sys).ok, true);
	const loaded = loadRun(storage, sys).snapshot!;
	assert.deepEqual(loaded.emberBoons, progress);
	const first = progress.offers[0].ids[0];
	assert.equal(
		chooseAdventureBoon(loaded, sys, first)[0].type,
		EVT.boonSelected,
	);
	assert.equal(loaded.emberBoons?.offers.length, 1);
	assert.deepEqual(step(loaded, { sec: 0.05 }, sys), []);
	const second = loaded.emberBoons!.offers[0].ids[0];
	chooseAdventureBoon(loaded, sys, second);
	step(loaded, { sec: 0.05 }, sys);
	assert.ok(loaded.elapsedSec > before);
	tickBuffs(loaded, 12);
	assert.equal(currentWeapon(loaded, sys).cooldownSec, baseline);

	const eternal = field();
	createEternalRuntime(eternal.state);
	defeatEnemy(
		eternal.state,
		eternal.sys,
		addTestEnemy(eternal.state, eternal.sys, "ice_ram"),
		eternal.events,
	);
	assert.equal(eternal.progress.offers.length, 0);
});
