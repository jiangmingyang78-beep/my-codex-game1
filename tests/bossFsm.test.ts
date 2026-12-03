import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { loadRun, saveRun } from "@/core/save";
import type { EnemyState, GameEvent } from "@/core/types";
import { JuiceBus } from "@/game/feedback/juiceBus";
import { hitEnemy, updateEnemies } from "@/systems/EnemyManager";
import {
	BOSS_TIMING,
	type BossBeat,
	type BossFsm,
	advanceBossFsm,
	bossDamageMultiplier,
	bossParryTiming,
	bossStrikeToken,
	createBossFsm,
	registerBossParry,
	updateBossTier,
} from "@/systems/combat/bossFsm";
import { bossPattern } from "@/systems/combat/bossMoves";
import { stepCombat } from "@/systems/combat/combat";
import { PLAYER } from "@/systems/combat/ecology";
import { heroAttack } from "@/systems/combat/heroAttack";
import { getRiposteState, tryArmRiposteOnDash } from "@/systems/combat/riposte";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { moveHero } from "@/systems/movement";
import { damageHero, resetBucklerCooldown } from "@/systems/survival";
import { TILE } from "@/systems/world/worldTypes";
import {
	addTestEnemy,
	createMemoryStorage,
	createTestRun,
	getTestSystems,
} from "./fixtures/testFactories";

const beat: BossBeat = { windupSec: 0.6, activeSec: 0.2, recoverySec: 0.7 };
const plan: [BossBeat, BossBeat, BossBeat] = [beat, beat, beat];
function next(fsm: BossFsm) {
	return advanceBossFsm(fsm, fsm.remainingSec, true, plan);
}

test("boss probe, tell, two attacks, recovery and next probe run in order", () => {
	const state = createBossFsm();
	assert.equal(advanceBossFsm(state, 1, false, plan), undefined);
	assert.equal(state.phase, "probe");
	assert.equal(next(state), "tell");
	assert.equal(state.phase, "windup");
	assert.equal(bossParryTiming(state), null);
	advanceBossFsm(state, 0.4, true, plan);
	assert.equal(bossParryTiming(state), "open");
	advanceBossFsm(state, 0.1, true, plan);
	assert.equal(bossParryTiming(state), "perfect");
	assert.equal(next(state), "strike");
	assert.equal(state.phase, "combo");
	assert.deepEqual(bossStrikeToken(state), { cycle: 1, segment: 0 });
	assert.equal(next(state), "tell");
	assert.equal(state.phase, "combo");
	assert.equal(next(state), "strike");
	assert.deepEqual(bossStrikeToken(state), { cycle: 1, segment: 1 });
	assert.equal(next(state), undefined);
	assert.equal(state.phase, "recover");
	assert.equal(next(state), undefined);
	assert.equal(state.phase, "probe");
});

test("crossing below half health accelerates new tells and adds a third strike once", () => {
	const base = createBossFsm();
	next(base);
	const second = createBossFsm();
	assert.equal(updateBossTier(second, 0.5), false);
	assert.equal(updateBossTier(second, 0.499), true);
	assert.equal(updateBossTier(second, 0.2), false);
	assert.equal(updateBossTier(second, 0.9), false);
	next(second);
	assert.ok(second.remainingSec < base.remainingSec);
	for (let i = 0; i < 3; i++) {
		assert.equal(next(second), "strike");
		assert.equal(second.segment, i);
		if (i < 2) assert.equal(next(second), "tell");
	}
	next(second);
	assert.equal(second.phase, "recover");
});

test("only distinct combo segments count and the 1.6× window lasts three simulation seconds", () => {
	const state = createBossFsm();
	next(state);
	assert.equal(registerBossParry(state, { cycle: 1, segment: 0 }), false);
	next(state);
	const first = bossStrikeToken(state)!;
	assert.equal(registerBossParry(state, first), false);
	assert.equal(registerBossParry(state, first), false);
	assert.equal(state.parryMask, 1);
	assert.equal(state.phase, "combo");
	next(state);
	next(state);
	assert.equal(registerBossParry(state, { cycle: 0, segment: 1 }), false);
	assert.equal(registerBossParry(state, bossStrikeToken(state)!), true);
	assert.equal(state.phase, "staggered");
	assert.equal(state.remainingSec, BOSS_TIMING.staggerSec);
	assert.equal(bossDamageMultiplier(state), 1.6);
	advanceBossFsm(state, 2.95, false, plan);
	assert.equal(state.phase, "staggered");
	advanceBossFsm(state, 0.05, false, plan);
	assert.equal(state.phase, "probe");
	assert.equal(bossDamageMultiplier(state), 1);
});

function field(enemyId = "beacon_keeper", patch: Partial<EnemyState> = {}) {
	const base = getTestSystems();
	const sys = {
		...base,
		world: {
			...base.world,
			objectList: [],
			tiles: new Uint8Array(base.world.tiles.length).fill(TILE.path),
		},
	};
	const state = createTestRun({
		systems: sys,
		enemiesById: {},
		inventory: {},
		hero: { x: 805, y: 400, facingX: 1, facingY: 0, hunger: 80, light: 40 },
	});
	const boss = addTestEnemy(state, sys, enemyId, {
		x: state.hero.x + 20,
		y: state.hero.y,
		dirX: -1,
		dirY: 0,
		nightRound: 1,
		phase: "chase",
		targetId: PLAYER,
		...patch,
	});
	const events: GameEvent[] = [];
	return { state, sys, boss, events };
}

test("actual second-phase AI telegraphs charge, sweep and the centered area finisher", () => {
	const { state, sys, boss, events } = field("beacon_keeper", { hp: 8 });
	state.hero.invulnerableSec = 20;
	for (let i = 0; i < 20; i++) {
		updateEnemies(state, sys, 0.05, events);
		state.elapsedSec += 0.05;
		if (boss.bossFsm?.phase === "windup") break;
	}
	assert.equal(boss.bossFsm?.tier, 2);
	assert.equal(
		events.filter((e) => e.type === EVT.enemyPhaseChanged).length,
		1,
	);
	assert.equal(boss.bossFsm?.phase, "windup");
	for (let i = 0; i < 100; i++) {
		updateEnemies(state, sys, 0.05, events);
		state.elapsedSec += 0.05;
		if (boss.bossFsm?.phase === "recover") break;
	}
	assert.deepEqual(
		events.filter((e) => e.type === EVT.windup).map((e) => e.payload.attack),
		["charge", "sweep", "aoe"],
	);
	const aoe = events.find((e) => e.type === EVT.enemyAoeDetonated);
	assert.ok(aoe && aoe.x === boss.aimX && aoe.y === boss.aimY);
});

test("a buckler block and dash-frame defense stagger the actual enemy and persist exact hit damage", () => {
	const { state, sys, boss, events } = field("beacon_keeper");
	const pattern = bossPattern(sys.data.enemies.get(boss.enemyId)!, 0).moves;
	const fsm = createBossFsm();
	boss.bossFsm = fsm;
	boss.phase = "attack";
	advanceBossFsm(fsm, fsm.remainingSec, true, pattern);
	advanceBossFsm(fsm, fsm.remainingSec, true, pattern);
	state.inventory.iron_buckler = 1;
	resetBucklerCooldown(state);
	const source = () => ({
		x: boss.x,
		y: boss.y,
		enemyId: boss.id,
		bossStrike: bossStrikeToken(fsm),
	});
	assert.equal(
		damageHero(state, sys, 2, events, boss.enemyId, source()),
		false,
	);
	assert.equal(fsm.parryMask, 1);
	assert.equal(fsm.phase, "combo");
	advanceBossFsm(fsm, fsm.remainingSec, true, pattern);
	advanceBossFsm(fsm, fsm.remainingSec, true, pattern);
	moveHero(state, sys, { moveX: 1, moveY: 0, dashPressed: true }, 0.016);
	assert.equal(
		damageHero(state, sys, 2, events, boss.enemyId, source()),
		false,
	);
	assert.equal(fsm.phase, "staggered");
	assert.equal(events.filter((e) => e.type === EVT.bossStaggered).length, 1);
	assert.equal(hitEnemy(state, sys, boss, 1, events), true);
	assert.equal(boss.hp, 16.4);
	assert.equal(events.find((e) => e.type === EVT.hit)?.payload.damage, 1.6);
	boss.hp = 0.4;
	const storage = createMemoryStorage();
	assert.ok(saveRun(storage, state, sys).ok);
	const restored = loadRun(storage, sys).snapshot!.enemiesById[boss.id];
	assert.equal(restored.hp, 0.4);
	assert.deepEqual(restored.bossFsm, fsm);
});

test("gold tell plus landed counter breaks the correct target even before the first strike", () => {
	const { state, sys, boss, events } = field("beacon_keeper");
	const fsm = createBossFsm();
	boss.bossFsm = fsm;
	boss.phase = "windup";
	next(fsm);
	fsm.remainingSec = 0.1;
	assert.equal(tryArmRiposteOnDash(state, sys, events), true);
	assert.equal(
		events.find((e) => e.type === EVT.COMBAT_RIPOSTE_ARMED)?.payload.perfect,
		true,
	);
	assert.ok(getRiposteState(state).armed);
	assert.ok(heroAttack(state, sys, events));
	assert.equal(fsm.phase, "staggered");
	const guard = events.find((e) => e.type === EVT.bossStaggered);
	assert.ok(guard);
	assert.equal(guard.payload.id, boss.id);
	assert.equal(guard.payload.perfect, true);
	assert.equal(guard.payload.durationSec, BOSS_TIMING.staggerSec);
	assert.equal(guard.payload.damageMultiplier, BOSS_TIMING.damageMultiplier);

	const sounds: string[] = [];
	const effects: [number, number][] = [];
	const bus = new JuiceBus(
		{ triggerImpact: (ms, _shake, zoom) => effects.push([ms, zoom]) },
		undefined,
		(sound) => sounds.push(sound),
	);
	bus.playEventSound("guard_break", guard);
	assert.deepEqual(sounds, ["guard_break"]);
	assert.deepEqual(effects, [[125, 0.05]]);
});

test("a valid white flash dodge counts toward the current combo's guard break", () => {
	const { state, sys, boss, events } = field("beacon_keeper");
	const fsm = createBossFsm();
	boss.bossFsm = fsm;
	next(fsm);
	next(fsm);
	registerBossParry(fsm, bossStrikeToken(fsm)!);
	next(fsm);
	boss.phase = "windup";
	fsm.remainingSec = 0.18;
	assert.ok(tryArmRiposteOnDash(state, sys, events));
	assert.equal(fsm.phase, "staggered");
	assert.equal(
		events.find((e) => e.type === EVT.bossStaggered)?.payload.perfect,
		false,
	);
});

test("a normal white tell does not immediately break guard and Eternal keeps its original enemy AI", () => {
	const { state, sys, boss, events } = field("beacon_keeper");
	const fsm = createBossFsm();
	boss.bossFsm = fsm;
	boss.phase = "windup";
	next(fsm);
	fsm.remainingSec = 0.19;
	assert.ok(tryArmRiposteOnDash(state, sys, events));
	assert.ok(heroAttack(state, sys, events));
	assert.equal(fsm.phase, "windup");
	assert.equal(
		events.some((e) => e.type === EVT.bossStaggered),
		false,
	);

	const eternal = field("frozen_guard");
	createEternalRuntime(eternal.state);
	stepCombat(
		eternal.state,
		eternal.sys,
		{ attackPressed: false },
		0.05,
		eternal.events,
	);
	assert.equal(eternal.boss.bossFsm, undefined);
});
