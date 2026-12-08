import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { createRun } from "@/core/run";
import {
	encodeRun,
	parseEnvelope,
	parseSnapshot,
} from "@/core/runSaveEnvelope";
import { getSystems } from "@/core/systems";
import type { GameEvent } from "@/core/types";
import { INK_LIMITS } from "@/features/ink/sim/inkAbilityConfig";
import { inkArchive } from "@/features/ink/sim/inkArchive";
import { dispatchInkAction } from "@/features/ink/sim/inkGridBake";
import {
	getInkState,
	isInsideInkSeal,
	isTileScarred,
	canHarvestInkRift,
	sampleInkPolarity,
} from "@/features/ink/sim/inkPolarity";
import {
	revertInkColor,
	stepInkStage,
	tickInkWorld,
	toggleInkSeal,
} from "@/features/ink/sim/inkWorldSim";
import { interact } from "@/systems/world/interact";

import {
	InkMiracleState,
	InkPaletteBlend,
	inkRayStrength,
	inkShatterDecay,
	reshapeMiracle,
} from "@/features/ink/view/fx/inkMiracleState";
import { InkMiracleQuality } from "@/game/dev/snowGpuTimer";
import {
	MINERAL_LUT_HEIGHT,
	MINERAL_LUT_WIDTH,
	MINERAL_PALETTE,
	bakeMineralLut,
	mineralPaletteFor,
} from "@/features/ink/view/lighting/inkMineralPalette";
import { InkPostFxInputs } from "@/features/ink/view/lighting/inkPostFxInputs";

import { inkScrollSeedNumber } from "@/features/ink/view/ui/InkScrollExport";
import {
	inkBacklashRates,
	inkBacklashStrength,
} from "@/features/ink/view/lighting/inkBacklashModel";

function makeRun() {
	const sys = getSystems();
	const state = createRun({ seed: 42, systems: sys });
	return { state, sys };
}

test("4-stage ink state machine steps 0->4 and reverts with backlash", () => {
	const { state, sys } = makeRun();
	const events: GameEvent[] = [];
	for (let s = 1; s <= 4; s++) {
		assert.equal(stepInkStage(state, events), true);
		assert.equal(getInkState(state).stage, s);
		tickInkWorld(state, sys, 1, events, () => false);
	}
	assert.equal(stepInkStage(state, events), false);

	let backlashHit = 0;
	assert.equal(
		revertInkColor(state, events, (amt) => {
			backlashHit += amt;
			return true;
		}),
		true,
	);
	assert.equal(getInkState(state).stage, 0);
	assert.ok(getInkState(state).backlashSec > 0);
	assert.ok(backlashHit >= 1);
});

test("Cinnabar Seal preserves tiles and Stage 4 Reshape locks scarMask & applies blood-as-ink floor", () => {
	const { state, sys } = makeRun();
	const events: GameEvent[] = [];
	const ink = getInkState(state);
	ink.stage = 4;
	toggleInkSeal(state, sys, events);
	const sealTx = Math.floor(state.hero.x / sys.world.tileSize);
	const sealTy = Math.floor(state.hero.y / sys.world.tileSize);
	assert.equal(isInsideInkSeal(state, sealTx, sealTy), true);

	// Move hero away from seal so reshape modifies outside tiles while seal stays protected.
	state.hero.x += sys.world.tileSize * 8;
	dispatchInkAction(state, sys, "reshape_invert", events);
	const reshape = events.find(
		(event) => event.type === "ink.world_reshaped",
	)?.payload;
	assert.ok(reshape);
	assert.equal(reshape.inverted, true);
	assert.equal(reshape.phaseFlipped, true);
	assert.ok(Number(reshape.modifiedCells) > 0);
	assert.ok(ink.scarMask.size > 0);
	assert.ok(state.hero.hp >= 1);

	const portable = encodeRun(state, 123, true);
	const envelope = parseEnvelope(portable);
	assert.equal(envelope.ok, true);
	if (!envelope.ok) throw new Error(envelope.reason);
	const loaded = parseSnapshot(envelope, sys);
	assert.equal(loaded.ok, true);
	if (!loaded.ok) throw new Error(loaded.reason);

	for (const restored of [
		loaded.snapshot,
		createRun({ systems: sys }, loaded.snapshot),
	]) {
		assert.deepEqual(inkArchive(restored), inkArchive(state));
		assert.equal(isInsideInkSeal(restored, sealTx, sealTy), true);
		const scar = [...ink.scarMask][0].split(",").map(Number);
		assert.equal(isTileScarred(restored, scar[0], scar[1]), true);
	}

	const edited = JSON.parse(portable);
	edited.ink.stage = 1;
	assert.deepEqual(parseEnvelope(JSON.stringify(edited)), {
		ok: false,
		reason: "checksum_mismatch",
	});
});

test("Stage 4 INK_BLACK allows harvesting a hidden Ink Rift via interact once per tile", () => {
	const { state, sys } = makeRun();
	const { daySec } = sys.data.balance.clock;
	state.elapsedSec = daySec + 90;
	state.phase = "night";
	state.hero.light = 0;
	state.hero.x = sys.world.tileSize * 2;
	state.hero.y = sys.world.tileSize * 2;
	const ink = getInkState(state);
	ink.stage = 4;
	assert.equal(canHarvestInkRift(state, sys), true);

	const wood = state.inventory.wood ?? 0;
	const first = interact(state, sys);
	assert.equal(first.ok, true);
	assert.equal(
		state.hero.light,
		sys.data.balance.stats.light.max * INK_LIMITS.riftTorchRestoreRatio,
	);
	assert.equal(state.inventory.wood, wood + INK_LIMITS.riftWoodReward);
	state.hero.light = 0;
	assert.equal(canHarvestInkRift(state, sys), false);
	const second = interact(state, sys);
	assert.equal(second.ok, false);
	assert.ok(INK_LIMITS.minMaxHpFloor >= 4);
});

test("five mineral LUT ramps have exact endpoints and monotone display channels", () => {
	const width = MINERAL_LUT_WIDTH;
	const atlas = new Uint8ClampedArray(width * MINERAL_LUT_HEIGHT * 4);
	bakeMineralLut(atlas);
	const bounds = [
		[0x102329, 0xe3e7cb],
		[0x261f1e, 0xf5e7cb],
		[0x181c24, 0xedf2f2],
		[0x0d0d10, 0xf8f7ef],
		[0x251213, 0xfff4c5],
	];
	const packed = (at: number) =>
		(atlas[at] << 16) | (atlas[at + 1] << 8) | atlas[at + 2];
	assert.equal(MINERAL_LUT_HEIGHT, 5);
	for (let row = 0; row < MINERAL_LUT_HEIGHT; row++) {
		const start = width * row * 4;
		assert.equal(packed(start), bounds[row][0]);
		assert.equal(packed(start + (width - 1) * 4), bounds[row][1]);
		for (let x = 0; x < width; x++) {
			const at = start + x * 4;
			assert.equal(atlas[at + 3], 255);
			if (x > 0) {
				for (let c = 0; c < 3; c++)
					assert.ok(atlas[at + c] >= atlas[at + c - 4]);
			}
		}
	}
	assert.equal(mineralPaletteFor(0, "clear", false), MINERAL_PALETTE.natural);
	assert.equal(mineralPaletteFor(1, "clear", false), MINERAL_PALETTE.qinglu);
	assert.equal(mineralPaletteFor(2, "clear", false), MINERAL_PALETTE.qianjiang);
	assert.equal(mineralPaletteFor(3, "clear", false), MINERAL_PALETTE.yunyan);
	assert.equal(
		mineralPaletteFor(1, "freezing_fog", false),
		MINERAL_PALETTE.yunyan,
	);
	assert.equal(
		mineralPaletteFor(4, "blizzard", false),
		MINERAL_PALETTE.songyan,
	);
	assert.equal(mineralPaletteFor(4, "clear", true), MINERAL_PALETTE.jinbi);
});

test("palettes can reverse and queue a third ramp without a discontinuity", () => {
	const palette = new InkPaletteBlend();
	palette.update(0, 0);
	palette.update(1, 0.11);
	assert.equal(palette.blend, 0.5);
	palette.update(0, 0);
	assert.deepEqual([palette.from, palette.to, palette.blend], [1, 0, 0.5]);
	palette.update(4, 0.055);
	assert.equal(palette.to, 0);
	assert.equal(palette.blend, 0.84375);
	palette.update(4, 0.055);
	assert.deepEqual([palette.from, palette.to], [0, 4]);
	assert.ok(palette.blend < 1e-12);
});

test("miracle envelopes clear, preserve a lantern anchor and follow GPU sample tiers", () => {
	const { state, sys } = makeRun();
	const events: GameEvent[] = [];
	dispatchInkAction(state, sys, "reshape", events);
	const change = events.find((ev) => ev.type === EVT.inkWorldReshaped)!;
	assert.equal(reshapeMiracle(change.payload, true), "weather");
	assert.equal(reshapeMiracle({ weatherChanged: false }, true), undefined);
	assert.equal(reshapeMiracle({ phaseFlipped: true }, true), "dawn");
	assert.equal(reshapeMiracle({ phaseFlipped: true }, false), "eclipse");
	assert.deepEqual(
		[-0.1, 0, 0.3, 0.6, 0.9].map((t) => inkShatterDecay(t, 0.6)),
		[0, 0, 0.5, 1, 1],
	);
	assert.equal(inkRayStrength(0, 1.6), 0);
	assert.equal(inkRayStrength(0.18, 1.6), 1.6);
	assert.ok(inkRayStrength(0.5, 1.6) > inkRayStrength(0.8, 1.6));
	assert.equal(inkRayStrength(1, 1.6), 0);

	const quality = new InkMiracleQuality(true, false);
	for (let i = 0; i < 12; i++) quality.update(7, 60);
	assert.equal(quality.tier, "medium");
	for (let i = 0; i < 24; i++) quality.update(null, 44);
	assert.equal(quality.tier, "low");
	for (let i = 0; i < 90; i++) quality.update(3, 60);
	assert.equal(quality.tier, "medium");

	const u = new InkPostFxInputs();
	const fx = new InkMiracleState();
	const lantern = { x: 7, y: 8 };
	fx.burst("eclipse", 18, 28);
	fx.advance(0.24);
	fx.sync(u, 0.24, 4, "clear", quality.tier, false, lantern, true);
	assert.equal(u.paletteTo, MINERAL_PALETTE.jinbi);
	assert.equal(u.raySteps, 16);
	assert.ok(u.shatterStrength > 0 && u.rayStrength > 0);
	assert.deepEqual([u.rayX, u.rayY, u.rayFromSky], [7, 8, false]);
	fx.sync(u, 0, 4, "clear", "high", false, lantern, false);
	assert.deepEqual([u.raySteps, u.rayX, u.rayFromSky], [20, 18, true]);
	fx.sync(u, 0, 4, "clear", "low", false, lantern, true);
	assert.deepEqual([u.raySteps, u.rayStrength, u.shatterOffset], [0, 0, 1]);
	fx.advance(1);
	fx.sync(u, 1, 4, "clear", quality.tier, false, lantern, true);
	assert.deepEqual(
		[fx.active, u.shatterStrength, u.rayStrength],
		[false, 0, 0],
	);
	assert.equal(u.paletteTo, MINERAL_PALETTE.songyan);
});

test("Gray–Scott feed and kill follow clamped backlash and health-cap pressure", () => {
	const rates = { feed: 0, kill: 0 };
	inkBacklashRates(-1, rates);
	assert.deepEqual(rates, { feed: 0.029, kill: 0.062 });
	inkBacklashRates(0.5, rates);
	assert.ok(Math.abs(rates.feed - 0.036) < 1e-12);
	assert.ok(Math.abs(rates.kill - 0.0595) < 1e-12);
	inkBacklashRates(2, rates);
	assert.ok(Math.abs(rates.feed - 0.043) < 1e-12);
	assert.ok(Math.abs(rates.kill - 0.057) < 1e-12);
	assert.equal(inkBacklashStrength(0, 0, 0), 0);
	assert.equal(inkBacklashStrength(1, 1, 1), 1);
	const small = inkBacklashStrength(0.12, 0, 0);
	assert.ok(small > 0 && small < inkBacklashStrength(0.12, 0.6, 0));
	assert.ok(small < inkBacklashStrength(0.12, 0, 0.6));
});

test("scroll numbers are stable uppercase FNV-1a words for unsigned world seeds", () => {
	assert.equal(inkScrollSeedNumber(0), "350CA8AF");
	assert.equal(inkScrollSeedNumber(42), "87E38583");
	assert.equal(inkScrollSeedNumber(-1), "A6D2F922");
	assert.equal(inkScrollSeedNumber(-1), inkScrollSeedNumber(0xffffffff));
	assert.notEqual(inkScrollSeedNumber(42), inkScrollSeedNumber(43));
});
