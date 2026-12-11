import assert from "node:assert/strict";
import test from "node:test";
import { parseTape } from "@/core/commandTape";
import { captureCheckpoint } from "@/core/replayCheckpoint";
import { ReplayRunner } from "@/core/replayRunner";
import { createSimulation } from "@/core/simulation";
import { type DirectorTelemetry, advanceDirector, createDirector, directorRules } from "@/core/tensionDirector";
import type { GameEvent } from "@/core/types";

const high: DirectorTelemetry = {
  health: 0.15, fuel: 0.06, cold: 0.9, threat: 0.9, ink: 4, shelter: false,
};

test("macro advances through all four phases and Survival applies its gentler curve", () => {
  const adventure = createDirector("adventure", 3);
  const survival = createDirector("survival", 3);
  const phases = [adventure.directive.phase];
  for (let i = 0; i < 310; i++) {
    advanceDirector(adventure, 0.25, () => high, []);
    advanceDirector(survival, 0.25, () => high, []);
    const current = adventure.directive;
    if (i === 40) {
      assert.equal(current.phase, "peak");
      assert.equal(survival.directive.phase, "build_up");
      assert.ok(current.stress > survival.directive.stress);
      assert.ok(current.atmosphereIntensity > survival.directive.atmosphereIntensity);
      assert.equal(survival.directive.torchPulseUrgency, 0);
    }
    if (phases.at(-1) !== current.phase) phases.push(current.phase);
    if (current.phase === "relax") {
      assert.ok(current.spawnRateMultiplier < 0.3);
      assert.ok(current.respiteOpportunityBias > 0);
    }
    assert.ok(current.stress >= 0 && current.stress <= 100);
  }
  assert.deepEqual(phases.slice(0, 5), ["build_up", "peak", "peak_fade", "relax", "build_up"]);
});

function boundary(seed: number, mode: "adventure" | "survival" = "adventure") {
  const state = createDirector(mode, seed);
  const events: GameEvent[] = [];
  const directions = [];
  const hero = { x: 0, y: 0 };
  const enemy = { id: "do-not-expose", x: 110, y: 0 };
  let brightness = 9;
  const micro = {
    hero, tileSize: 16, torchRadius: () => 70,
    approaching: () => [enemy],
    lightAt: () => () => brightness,
  };
  const advance = () => advanceDirector(state, 0.25, () => high, events, micro);
  advance();
  enemy.x -= 4;
  advance();
  assert.equal(events.length, 0, "a lit approaching actor is silent");
  brightness = 0;
  hero.x += 10;
  advance();
  assert.equal(events.length, 0, "player movement alone is not an approach");
  enemy.x -= 4;
  advance();
  if (mode === "survival") {
    assert.equal(events.length, 0);
    return { events, directions, state };
  }
  assert.equal(events.length, 1);
  directions.push(events[0].payload.angle);
  assert.deepEqual(Object.keys(events[0].payload), ["angle", "distance", "intensity"]);
  assert.equal(events[0].x, null);
  assert.equal(events[0].y, null);
  assert.equal(events[0].payload.distance, 6);
  assert.equal(events[0].payload.angle, 0);
  enemy.x = 0;
  enemy.y = 115;
  hero.x = 0;
  for (let i = 0; i < Math.ceil(directorRules.micro.intervalSec / 0.25) - 1; i++) {
    enemy.y -= 2;
    advance();
    assert.equal(events.length, 1, "the shared cooldown suppresses another approach");
  }
  enemy.y -= 2;
  advance();
  assert.equal(events.length, 2);
  assert.equal(events[1].payload.angle, Math.PI / 2);
  directions.push(events[1].payload.angle);
  return { events, directions, state };
}

test("advancing darkness reports only direction, distance and strength at the configured interval", () => {
  assert.deepEqual(boundary(70), boundary(70));
  boundary(70, "survival");
});

test("new tapes restore macro and micro director state across replay seeks", () => {
  const sim = createSimulation({ seed: 380 });
  const recorder = ReplayRunner.record(sim, 60);
  for (let i = 0; i < 200; i++) {
    sim.queueInput({ moveX: i < 25 ? 1 : 0, attackPressed: i % 35 === 0 });
    sim.stepTicks(1);
  }
  const tape = parseTape(JSON.parse(JSON.stringify(recorder.exportTape())));
  assert.equal(tape.director, 1);
  const playback = new ReplayRunner(tape, 60);
  playback.seekToTick(145);
  playback.seekToTick(80);
  playback.seekToTick(200);
  assert.deepEqual(captureCheckpoint(playback.simulation.state.view), captureCheckpoint(sim.state.view));
  delete tape.director;
  assert.equal(new ReplayRunner(tape).simulation.state.view.legacyDirector, true);
});
