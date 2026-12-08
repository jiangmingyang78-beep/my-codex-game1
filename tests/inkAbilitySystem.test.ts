import assert from "node:assert/strict";
import test from "node:test";
import { advanceCycleWeather } from "@/core/advanceCycleWeather";
import { EVT } from "@/core/events";
import { heroAttack } from "@/systems/combat/heroAttack";
import { selectTarget } from "@/systems/combat/ecology";
import { RIPOSTE_CONFIG } from "@/systems/combat/riposteState";
import { tryArmRiposteOnMitigate } from "@/systems/combat/riposte";
import { activeTimedLights, syncRunLight } from "@/systems/world/runLight";
import { toggleTorchStance } from "@/systems/world/torchStance";
import { addTestEnemy } from "./fixtures/testFactories";
import { field } from "./fixtures/torchField";
import { createRun, step } from "@/core/run";
import { encodeRun, parseEnvelope, parseSnapshot } from "@/core/runSaveEnvelope";
import { getSystems } from "@/core/systems";
import type { GameEvent } from "@/core/types";
import { INK_LIMITS } from "@/systems/ink/inkAbilityConfig";
import { dispatchInkAction } from "@/systems/ink/inkGridBake";
import { getInkState, inkArchive, isInsideInkSeal, isTileScarred, canHarvestInkRift, sampleInkPolarity } from "@/systems/ink/inkPolarity";
import { InkFluidField } from "@/render/lighting/InkFluidField";
import { INK_RADIANCE_GRID_SIZE, mapPolarityCell, packInkRadianceGrid } from "@/systems/ink/inkRadianceGrid";
import {
  revertInkColor,
  stepInkStage,
  tickInkWorld,
  toggleInkSeal,
} from "@/systems/ink/inkWorldSim";
import { interact } from "@/systems/world/interact";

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

test("A fueled torch crosses from paper at camp to ink in dark terrain", () => {
  const { state, sys } = makeRun();
  const { daySec } = sys.data.balance.clock;
  state.elapsedSec = daySec + 90;
  state.phase = "night";
  const tx = Math.floor(state.hero.x / sys.world.tileSize);
  const ty = Math.floor(state.hero.y / sys.world.tileSize);
  const near = sampleInkPolarity(state, sys, tx, ty);
  state.hero.x += sys.world.tileSize * 20;
  state.hero.y += sys.world.tileSize * 20;
  const far = sampleInkPolarity(state, sys, tx + 20, ty + 20);
  assert.equal(near.polarity, "PAPER_WHITE");
  assert.equal(far.polarity, "INK_BLACK");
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
  const reshape = events.find((event) => event.type === "ink.world_reshaped")?.payload;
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

  for (const restored of [loaded.snapshot, createRun({ systems: sys }, loaded.snapshot)]) {
    assert.deepEqual(inkArchive(restored), inkArchive(state));
    assert.equal(isInsideInkSeal(restored, sealTx, sealTy), true);
    const scar = [...ink.scarMask][0].split(",").map(Number);
    assert.equal(isTileScarred(restored, scar[0], scar[1]), true);
  }

  const edited = JSON.parse(portable);
  edited.ink.stage = 1;
  assert.deepEqual(parseEnvelope(JSON.stringify(edited)), { ok: false, reason: "checksum_mismatch" });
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
  assert.equal(state.hero.light, sys.data.balance.stats.light.max * INK_LIMITS.riftTorchRestoreRatio);
  assert.equal(state.inventory.wood, wood + INK_LIMITS.riftWoodReward);
  state.hero.light = 0;
  assert.equal(canHarvestInkRift(state, sys), false);
  const second = interact(state, sys);
  assert.equal(second.ok, false);
  assert.ok(INK_LIMITS.minMaxHpFloor >= 4);
});

test("Stage 4 reshape holds clear weather through reload on Cold Wave day", () => {
  const { state, sys } = makeRun();
  const { daySec, nightSec } = sys.data.balance.clock;
  const cycle = daySec + nightSec;
  state.elapsedSec = 2 * cycle + daySec + 1;
  state.phase = "night";
  getInkState(state).stage = 4;
  dispatchInkAction(state, sys, "reshape", []);
  const envelope = parseEnvelope(encodeRun(state, 123, true));
  if (!envelope.ok) throw new Error(envelope.reason);
  const saved = parseSnapshot(envelope, sys);
  if (!saved.ok) throw new Error(saved.reason);
  const { weather } = createRun({ systems: sys }, saved.snapshot);
  advanceCycleWeather(weather, 89, state.elapsedSec + 89, cycle);
  assert.equal(weather.weatherId, "clear");
  advanceCycleWeather(weather, 1, state.elapsedSec + 90, cycle);
  assert.equal(weather.weatherId, "blizzard");
});

function inkField() {
  const f = field();
  f.state.elapsedSec = f.sys.data.balance.clock.daySec + 90;
  f.state.phase = "night";
  f.state.hero.light = f.sys.data.balance.stats.light.max;
  getInkState(f.state).stage = 4;
  return f;
}

test("dark riposte creates a stationary three-second paper light and clears accumulated soul drain", () => {
  const { state, sys, events, size } = inkField();
  const ink = getInkState(state);
  state.hero.light = 0;
  ink.hpDrainAccum = 0.83;
  addTestEnemy(state, sys, "ash_wolf", { x: state.hero.x + 2 * size, hp: 30 });
  const polarity = () =>
    sampleInkPolarity(
      state,
      sys,
      Math.floor(state.hero.x / size),
      Math.floor(state.hero.y / size),
    ).polarity;
  assert.equal(polarity(), "INK_BLACK");
  assert.ok(
    tryArmRiposteOnMitigate(state, "buckler_block", events, state.hero, sys),
  );
  assert.equal([...activeTimedLights(state)].length, 0);
  heroAttack(state, sys, events);
  const refund =
    RIPOSTE_CONFIG.lightOnHit + sys.data.balance.stats.light.max * 0.15;
  assert.equal(
    events.find((e) => e.type === EVT.COMBAT_RIPOSTE_STRIKE)?.payload
      .lightRestored,
    refund,
  );
  assert.equal(state.hero.light, refund);
  assert.equal(ink.hpDrainAccum, 0);
  assert.equal(polarity(), "PAPER_WHITE");
  const { x, y } = state.hero;
  state.hero.x += size * 8;
  assert.equal(polarity(), "INK_BLACK");
  state.elapsedSec += 2.999;
  assert.ok(syncRunLight(state, sys).getLightLevel(x, y).block > 0);
  state.elapsedSec += 0.0011;
  assert.equal(syncRunLight(state, sys).getLightLevel(x, y).block, 0);
  state.hero.x = x;
  assert.equal(polarity(), "INK_BLACK");
});

test("Snuffed Crimson multiplies Dim acquisition radius while retaining an existing pursuit", () => {
  const { state, sys, events, size } = field();
  const def = sys.data.enemies.get("ash_wolf")!;
  const enemy = addTestEnemy(state, sys, def.id, {
    x: state.hero.x + size * 3,
  });
  toggleTorchStance(state, "dim", events, sys);
  assert.equal(selectTarget(state, sys, enemy, def), state.hero);
  getInkState(state).stage = 3;
  enemy.nextSense = 0;
  assert.equal(selectTarget(state, sys, enemy, def), state.hero);
  enemy.targetId = undefined;
  enemy.nextSense = 0;
  assert.equal(selectTarget(state, sys, enemy, def), undefined);
  enemy.x = state.hero.x + size;
  enemy.nextSense = 0;
  assert.equal(selectTarget(state, sys, enemy, def), state.hero);
});

test("F and X in one step bake a substantially larger safe paper area than an ordinary torch", (t) => {
  function bake(flare: boolean) {
    const { state, sys, tx, ty } = inkField();
    const events = step(
      state,
      {
        sec: 0.016,
        input: {
          torchStancePressed: flare ? "flare" : undefined,
          inkAction: "reshape",
        },
      },
      sys,
    );
    assert.ok(events.some((e) => e.type === EVT.inkWorldReshaped));
    let safe = 0;
    for (let dy = -5; dy <= 5; dy++)
      for (let dx = -5; dx <= 5; dx++) {
        if (state.elements.at(tx + dx, ty + dy)?.meltedSnow) safe++;
      }
    return safe;
  }
  const normal = bake(false);
  const flared = bake(true);
  t.diagnostic(`safe tiles: normal=${normal}, flare=${flared}`);
  assert.ok(flared >= normal + 12);
});

test("InkFluidField impulse ring buffer bounds zero-alloc capacity across overflow splats", () => {
  const f = new InkFluidField(false, false);
  for (let i = 0; i < 32; i++) {
    f.queueSplat(0.1 * (i % 9), 0.5, 0.08, 0.2, -0.1, 0.4, 0.5, 0.3, 0.2);
  }
  assert.equal(f.queuedCount, f.maxSplats);
  assert.equal(f.tier, "medium");
  const noop = () => undefined;
  let draws = 0;
  const gl = new Proxy(
    {
      FRAMEBUFFER_COMPLETE: 0x8cd5,
      COMPILE_STATUS: 0x8b81,
      LINK_STATUS: 0x8b82,
      TEXTURE0: 0x84c0,
      getExtension: () => null,
      createShader: () => ({}),
      getShaderParameter: () => true,
      createProgram: () => ({}),
      getProgramParameter: () => true,
      getAttribLocation: () => 0,
      getUniformLocation: () => ({}),
      createTexture: () => ({}),
      createFramebuffer: () => ({}),
      createBuffer: () => ({}),
      checkFramebufferStatus: () => 0x8cd5,
      getParameter: (k: number) => (k === 0x84c0 ? 0x84c0 : null),
      isEnabled: () => false,
      drawArrays: () => draws++,
    } as Record<string, unknown>,
    { get: (t, p) => (typeof p === "string" && p in t ? t[p] : typeof p === "string" && /^[A-Z0-9_]+$/.test(p) ? 1 : noop) },
  ) as unknown as WebGLRenderingContext;
  f.step(gl);
  assert.equal(draws, 1);
  assert.equal(f.queuedCount, f.maxSplats - 4);
  f.destroy(gl);
});

test("inkRadianceGrid Uint8Array packing and Yin-Yang polarity mapping invert cleanly", () => {
  const { state, sys, tx, ty } = inkField();
  const buf = new Uint8Array(INK_RADIANCE_GRID_SIZE * INK_RADIANCE_GRID_SIZE * 4);
  const bounds = { originX: 0, originY: 0, worldW: 1, worldH: 1, centerTx: tx, centerTy: ty, signature: "" };
  packInkRadianceGrid(state, sys, buf, bounds);
  assert.equal(buf.length, 128 * 128 * 4);
  assert.deepEqual(mapPolarityCell(255, 0, 0, false), { occluder: true, glyph: false });
  assert.deepEqual(mapPolarityCell(255, 0, 0, true), { occluder: false, glyph: false });
  assert.deepEqual(mapPolarityCell(0, 255, 0, true), { occluder: true, glyph: false });
});
