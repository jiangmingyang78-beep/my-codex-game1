import assert from "node:assert/strict";
import test from "node:test";
import {
	setAudioMuted,
	unlockAudioContext,
	withSoundEffect,
} from "@/audio/audioRuntime";
import { EVT, makeEvent } from "@/core/events";
import { step } from "@/core/run";
import { AtmosphereAudio } from "@/game/audio/atmosphereAudio";
import { presentWorldFeedback } from "@/game/feedback/worldFeedback";
import { CombatTempo } from "@/game/feedback/CombatTempo";
import { presentCombatFeedback } from "@/game/feedback/combatFeedback";
import { JuiceBus } from "@/game/feedback/juiceBus";
import { presentEvents } from "@/game/session/eventFeedback";
import { FakeContext, installAudio } from "./audio/fakeAudio";
import {
	addTestEnemy,
	createTestRun,
	getTestSystems,
	makeStepInput,
} from "./fixtures/testFactories";

type Sound = "on" | "mute" | "unavailable" | "failure";
function replay(sound: Sound, visuals: boolean) {
	setAudioMuted(sound === "mute");
	if (sound !== "unavailable") unlockAudioContext();
	const sys = getTestSystems();
	const state = createTestRun({ hero: { facingX: 1, facingY: 0 } });
	const enemies = [17, 21].map((dx) =>
		addTestEnemy(state, sys, "ash_wolf", {
			x: state.hero.x + dx,
			y: state.hero.y,
			hp: 1,
		}),
	);
	const clock = new CombatTempo();
	const steps: number[] = [];
	const stops: unknown[] = [];
	const results: [number, string, unknown][] = [];
	const sounds: string[] = [];
	const effects: unknown[] = [];
	const camera: unknown[] = [];
	let failures = 0;
	const stop = (ms: number, force = false) => {
		stops.push([ms, force]);
		clock.triggerHitstop(ms, force);
	};
	const emit = visuals ? (e: unknown) => effects.push(e) : undefined;
	const bus = new JuiceBus(
		{
			triggerImpact(ms, shake, zoom, immediate) {
				stop(ms, true);
				camera.push([shake, zoom, immediate]);
			},
		},
		emit,
		(name) =>
			withSoundEffect(() => {
				if (sound === "failure") {
					failures++;
					throw new Error("device disconnected");
				}
				sounds.push(name);
			}),
	);
	const outputs = {
		triggerHitstop: stop,
		shake: (spec: unknown) => camera.push(spec),
		flash: (ms: number, color: number) => {
			if (visuals) effects.push([ms, color]);
		},
		spawnFloatingNumber: (...args: unknown[]) => {
			if (visuals) effects.push(args);
		},
	};
	for (let frame = 0; frame < 60; frame++) {
		clock.advance(16);
		const ms = clock.consumeStepDt(16);
		steps.push(ms);
		if (!ms) continue;
		const events = step(
			state,
			{ sec: ms / 1000, input: makeStepInput({ attackPressed: true }) },
			sys,
		);
		for (const e of events)
			if (e.type === EVT.hit || e.type === EVT.enemyDefeated)
				results.push([frame, e.type, e.payload.damage]);
		if (frame === 0)
			events.push(
				makeEvent(EVT.bossStaggered, 1, 2),
				makeEvent(EVT.COMBAT_RIPOSTE_ARMED, 1, 2, {
					elements: ["ice", "scorched", "water"],
				}),
			);
		presentEvents(events, sys, bus);
		presentWorldFeedback(events, { apply() {} }, emit);
		presentCombatFeedback(events, outputs, state.hero.x, state.hero.y);
	}
	return {
		sounds,
		effects,
		failures,
		game: {
			steps,
			stops,
			camera,
			results,
			hp: enemies.map((e) => e.hp),
			hero: state.hero,
			elapsed: state.elapsedSec,
			rng: state.rngStreams,
			loot: state.rngState,
		},
	};
}

test("same-frame hits and kills preserve damage, clocks and RNG across independent outputs", (t) => {
	installAudio(t);
	const unavailable = replay("unavailable", true);
	const baseline = replay("on", true);
	const { game, effects, sounds } = baseline;
	assert.ok(effects.length > 0);
	assert.equal(sounds.filter((s) => s === "hit").length, 1);
	const hits = game.results.filter(([, type]) => type === EVT.hit);
	assert.equal(hits.length, 2);
	assert.ok(
		hits.every(([, , damage]) => typeof damage === "number" && damage > 0),
	);
	assert.equal(
		game.results.filter(([, type]) => type === EVT.enemyDefeated).length,
		2,
	);
	assert.equal(new Set(game.results.map(([frame]) => frame)).size, 1);
	assert.ok(game.hp.every((hp) => hp <= 0));
	assert.deepEqual(game.steps.slice(0, 9), [16, 0, 0, 0, 0, 0, 0, 0, 16]);
	assert.deepEqual(unavailable, { game, effects, sounds: [], failures: 0 });
	for (const sound of ["on", "mute", "failure"] as const) {
		for (const visuals of [true, false]) {
			assert.deepEqual(
				replay(sound, visuals),
				{
					game,
					effects: visuals ? effects : [],
					sounds: sound === "on" ? sounds : [],
					failures: sound === "failure" ? sounds.length : 0,
				},
				sound + "/" + visuals,
			);
		}
	}
});

test("chemistry audio survives a missing emitter and still respects the four-steam cap", (t) => {
	let starts = 0;
	class ChemistryContext extends FakeContext {
		createBufferSource() {
			const node = super.createBufferSource();
			node.start = () => {
				starts++;
			};
			return node;
		}
	}
	installAudio(t, ChemistryContext);
	unlockAudioContext();
	const steam = makeEvent("element.steam", 10, 20);
	const cue = makeEvent("element.cue.steam_burst", 10, 20);
	let tiles = 0;
	const terrain = {
		apply() {
			tiles++;
		},
	};
	presentWorldFeedback([steam, steam, steam, steam, cue], terrain);
	assert.equal(starts, 0);
	presentWorldFeedback([cue, cue], terrain);
	assert.equal(starts, 1);
	assert.equal(tiles, 7);
});

test("directional voices preserve gain and pan and pressure pulses use a scene-local cooldown", () => {
	const trace: unknown[] = [];
	const audio = new AtmosphereAudio((...args) => trace.push(args));
	audio.direction({
		kind: "director.cue.twig_snap",
		intensity: 1,
		angle: Math.PI,
		distance: 8,
	});
	audio.direction({
		kind: "director.cue.dark_footstep",
		intensity: 0,
		angle: 0,
		distance: 8,
	});
	audio.update(0, 1, 0.035);
	audio.update(0, 0, 1);
	assert.deepEqual(trace, [
		["twigSnap", { gain: 1, pan: -0.75 }],
		["darkFootstep", { gain: 0.38, pan: 0.75 }],
	]);
	audio.update(0, 1, 1);
	audio.update(1.79, 1, 1);
	assert.equal(trace.length, 4);
	audio.update(0.02, 1, 0.5);
	new AtmosphereAudio((...args) => trace.push(args)).update(0, 1, 1);
	const pulse = [
		["pressureHeart", { gain: 0.8 }],
		["pressurePine", { gain: 0.55 }],
	];
	assert.deepEqual(trace.slice(2), [
		...pulse,
		["pressureHeart", { gain: 0.4 }],
		["pressurePine", { gain: 0.275 }],
		...pulse,
	]);
});
