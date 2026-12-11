import assert from "node:assert/strict";
import test from "node:test";
import { applyCommand } from "@/core/commands";
import { parseTape } from "@/core/commandTape";
import type { InkGestureCommand, InkTile } from "@/core/inkGestureCommand";
import { captureCheckpoint } from "@/core/replayCheckpoint";
import { ReplayRunner } from "@/core/replayRunner";
import { createSimulation } from "@/core/simulation";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { INK_GESTURE as rules, INK_LIMITS } from "@/features/ink/sim/inkAbilityConfig";
import { INK_CUE } from "@/features/ink/sim/inkCues";
import { limitInkTarget } from "@/features/ink/sim/inkGestureGeometry";
import { getInkState, isInsideInkSeal, scarKey } from "@/features/ink/sim/inkPolarity";
import { tickInkWorld, toggleInkSeal } from "@/features/ink/sim/inkWorldSim";
import { runTerrain } from "@/systems/world/runTerrain";
import { addTestEnemy, createTestRun, getTestSystems } from "./fixtures/testFactories";

const gesture = "INK_GESTURE_CAST";

function tileOf(run: RunState, sys: Systems): InkTile {
  return { x: Math.floor(run.hero.x / sys.world.tileSize), y: Math.floor(run.hero.y / sys.world.tileSize) };
}

function position(sys: Systems, tile: InkTile) {
  const s = sys.world.tileSize;
  return { x: (tile.x + 0.5) * s, y: (tile.y + 0.5) * s };
}

function getOpenLine(run: RunState, sys: Systems) {
  const terrain = runTerrain(run, sys);
  for (let y = 8; y < sys.world.heightTiles - 8; y++) {
    for (let x = 8; x < sys.world.widthTiles - 15; x++) {
      if (Array.from({ length: 8 }, (_, i) => x + i).every((tx) =>
        !terrain.fireproof(tx, y) && (terrain.flowHeight?.(tx, y) ?? 0) >= 0)) {
        Object.assign(run.hero, position(sys, { x, y }));
        return { x, y };
      }
    }
  }
  throw new Error("Expected an open line in the adventure map");
}

test("records normalized casts and replays all effects, including checkpoints and backward seeks", () => {
  for (const gestureType of ["slash", "circle", "seal"] as const) {
    const sim = createSimulation({ seed: 380 });
    const recording = ReplayRunner.record(sim, 30);
    for (let stage = 1; stage <= 4; stage++) {
      sim.queueInput({ inkAction: "step_stage" });
      sim.stepTicks(35);
    }
    const run = sim.state.view;
    assert.equal(getInkState(run).stage, 4);
    const here = tileOf(run, sim.state.systems);
    const command: InkGestureCommand = gestureType === "slash"
      ? { type: gesture, gestureType, start: here, end: { x: here.x + 400, y: here.y } }
      : { type: gesture, gestureType, center: { x: here.x + 500, y: here.y + 2 } };
    sim.state.drainEvents();
    sim.queueInput({}, [command]);
    sim.stepTicks(5);
    const liveEvents = sim.state.drainEvents();
    assert.ok(liveEvents.some((event) => event.type === INK_CUE.gesture));
    const tape = parseTape(JSON.parse(JSON.stringify(recording.exportTape())));
    assert.deepEqual(tape.entries.filter((e) => e[1] === "command").map((e) => e[2]), [command]);
    const checkpoint = captureCheckpoint(run);
    const replay = new ReplayRunner(tape, 30);
    replay.seekToTick(140);
    replay.seekToTick(90);
    replay.seekToTick(140);
    replay.simulation.state.drainEvents();
    replay.stepForward(5);
    assert.deepEqual(replay.simulation.state.drainEvents(), liveEvents);
    assert.deepEqual(captureCheckpoint(replay.simulation.state.view), checkpoint);
    assert.throws(() => parseTape({
      ...tape,
      entries: [[1, "command", { type: gesture, gestureType: "circle", center: { x: 1.5, y: 7 } }]],
    }), /Invalid tape entry/);
  }
});

test("circle clamps its center, shares X and pays the coarse or complete stage cost", () => {
  const sys = getTestSystems();
  for (const stage of [0, 1, 2, 3, 4] as const) {
    const run = createTestRun({ systems: sys });
    const here = getOpenLine(run, sys);
    const ink = getInkState(run);
    ink.stage = stage;
    const pos = { x: here.x + 2000, y: here.y };
    const command: InkGestureCommand = { type: gesture, gestureType: "circle", center: pos };
    const events: GameEvent[] = [];
    const { hp, hunger } = run.hero;
    const elapsed = run.elapsedSec;
    assert.equal(applyCommand(run, sys, command, events).ok, true);
    const cue = events.find((event) => event.type === INK_CUE.gesture)!;
    assert.equal(cue.x, position(sys, { x: here.x + rules.maxReachTiles, y: here.y }).x);
    assert.equal(cue.payload.radius, (stage === 4 ? 5 : 4) * sys.world.tileSize);
    assert.equal(ink.reshapeCooldownSec, INK_LIMITS.reshapeCooldownSec);
    assert.equal(applyCommand(run, sys, command, events).ok, false);
    if (stage < 4) {
      assert.equal(run.hero.hp, hp - INK_LIMITS.coarseReshapeHpCost);
      assert.equal(run.hero.hunger, hunger - INK_LIMITS.coarseReshapeHungerCost);
    } else {
      assert.ok(ink.maxHpPenalty > 0);
      assert.ok(run.elapsedSec > elapsed);
      assert.equal(run.weather.clearUntilSec - run.elapsedSec, rules.clearSec);
    }
  }
});

test("slash clamps length, shatters its targets and skips tiles under the Z seal", () => {
  const sys = getTestSystems();
  const run = createTestRun({ systems: sys, enemiesById: {} });
  const here = getOpenLine(run, sys);
  const ink = getInkState(run);
  ink.stage = 4;
  const events: GameEvent[] = [];
  toggleInkSeal(run, sys, events);
  const exposed = { x: here.x + 5, y: here.y };
  const end = { x: here.x + rules.slashLengthTiles, y: here.y };
  const enemy = addTestEnemy(run, sys, "snow_weasel", { ...position(sys, exposed), hp: 20 });
  enemy.chemistryStatus = { brittle: 1, wet: 0, iceContact: true, wetFrozen: false };
  run.elements.chemistry.load([
    [here.x, here.y, 0, 0, 10, 0, 0, 0],
    [exposed.x, exposed.y, 0, 5, 10, 0, 0, 0],
  ]);
  assert.equal(applyCommand(run, sys, {
    type: gesture, gestureType: "slash", start: here, end: { x: here.x + 300, y: here.y },
  }, events).ok, true);
  assert.ok(enemy.hp < 20 - rules.slashDamage);
  assert.ok((enemy.knockbackVx ?? 0) > 0);
  assert.equal(enemy.chemistryStatus.brittle, 0);
  assert.equal(run.elements.chemistry.get(exposed.x, exposed.y)?.crystal, 0);
  assert.equal(run.elements.chemistry.get(exposed.x, exposed.y)?.ice, 0);
  assert.ok(run.elements.chemistry.get(here.x, here.y)?.crystal);
  assert.equal(ink.scarMask.has(scarKey(here.x, here.y)), false);
  assert.equal(ink.scarMask.has(scarKey(exposed.x, exposed.y)), true);
  assert.equal(events.find((ev) => ev.type === INK_CUE.gesture)?.payload.endX, position(sys, end).x);
});

test("seal protects a remote area, shocks a wet enemy and temporarily boosts an existing seal", () => {
  const sys = getTestSystems();
  const run = createTestRun({ systems: sys, enemiesById: {} });
  const here = getOpenLine(run, sys);
  const events: GameEvent[] = [];
  const requested = { x: here.x + 800, y: here.y + 800 };
  const center = limitInkTarget(here, requested, rules.maxReachTiles);
  const wet = addTestEnemy(run, sys, "snow_weasel", { ...position(sys, center), hp: 20 });
  wet.chemistryStatus = { wet: 2, brittle: 0, iceContact: false, wetFrozen: false };
  assert.equal(applyCommand(run, sys, { type: gesture, gestureType: "seal", center: requested }, events).ok, true);
  assert.equal(wet.hp, 20 - rules.sealDamage);
  assert.equal(isInsideInkSeal(run, center.x, center.y), true);
  tickInkWorld(run, sys, rules.sealSec, events, () => false);
  assert.equal(isInsideInkSeal(run, center.x, center.y), false);
  toggleInkSeal(run, sys, events);
  assert.equal(applyCommand(run, sys, { type: gesture, gestureType: "seal", center: here }, events).ok, true);
  const edge = here.x + INK_LIMITS.sealRadiusTiles + 1;
  assert.equal(isInsideInkSeal(run, edge, here.y), true);
  tickInkWorld(run, sys, rules.sealSec, events, () => false);
  assert.equal(isInsideInkSeal(run, edge, here.y), false);
  assert.equal(isInsideInkSeal(run, here.x, here.y), true);
});
