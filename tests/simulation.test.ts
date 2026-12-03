import assert from "node:assert/strict";
import { test } from "node:test";
import { EVT } from "@/core/events";
import { createSimulation } from "@/core/simulation";
import { SimulationClock } from "@/core/simulationClock";
import { getSystems } from "@/core/systems";

test("seeded rule simulation advances 1000 ticks in Node and replays identically", () => {
  assert.equal(typeof document, "undefined");
  assert.equal(typeof window, "undefined");
  const first = createSimulation({ seed: 42 });
  const second = createSimulation({ seed: 42 });
  first.stepTicks(1000);
  second.stepTicks(400);
  second.stepTicks(600);
  const snapshot = first.snapshot();
  assert.equal(snapshot.ticks, 1000);
  assert.equal(snapshot.run.status, "playing");
  assert.ok(Math.abs(snapshot.run.elapsedSec - 1000 / 60) < 1e-9);
  assert.deepEqual(snapshot, second.snapshot());
  assert.ok(snapshot.events.some(({ type }) => type === EVT.saveDue));
  assert.notEqual(first.state.drainEvents().length, 0);
  assert.deepEqual(first.state.drainEvents(), []);
  assert.ok(snapshot.events.length > 0);
});

test("fixed clock accumulates elapsed time at 1x/2x/4x and ignores paused time", () => {
  const samples: number[] = [];
  const clock = new SimulationClock(0.02, (sec) => samples.push(sec));
  assert.equal(clock.advance(0.01), 0);
  clock.setPaused(true);
  assert.equal(clock.advance(100), 0);
  clock.setPaused(false);
  assert.equal(clock.advance(0.01), 1);
  clock.setSpeed(2);
  assert.equal(clock.advance(0.02), 2);
  clock.setSpeed(4);
  assert.equal(clock.advance(0.02), 4);
  clock.setPaused(true);
  clock.stepTicks(1);
  assert.equal(clock.ticks, 8);
  assert.deepEqual(samples, Array(8).fill(0.02));
  assert.throws(() => clock.stepTicks(-1), RangeError);
});

test("fixed simulation steps cross multiple day/night boundaries", () => {
  const base = getSystems();
  const balance = structuredClone(base.data.balance);
  balance.clock.daySec = 2;
  balance.clock.nightSec = 2;
  const simulation = createSimulation({ seed: 7, systems: { ...base, data: { ...base.data, balance } } });
  simulation.stepTicks(1000);
  const snapshot = simulation.snapshot();
  assert.equal(snapshot.run.day, 5);
  assert.equal(snapshot.run.phase, "day");
  assert.equal(snapshot.events.filter(({ type }) => type === EVT.dusk).length, 4);
  assert.equal(snapshot.events.filter(({ type }) => type === EVT.dawn).length, 4);
});

test("input received between ticks is preserved without repeating its edge", () => {
  const simulation = createSimulation({ seed: 42 });
  assert.equal(simulation.advanceFrame(1 / 120, { attackPressed: true }), 0);
  assert.equal(simulation.advanceFrame(1 / 120), 1);
  assert.equal(simulation.snapshot().events.filter(({ type }) => type === EVT.swing).length, 1);
  simulation.stepTicks(120);
  assert.equal(simulation.snapshot().events.filter(({ type }) => type === EVT.swing).length, 1);
});

test("equal time and held movement produce identical state across frame partitions", () => {
  const coarse = createSimulation({ seed: 42 });
  const fine = createSimulation({ seed: 42 });
  const input = { moveX: 1 };
  assert.equal(coarse.advanceFrame(0.5, input), 30);
  for (let i = 0; i < 60; i++) fine.advanceFrame(1 / 120, input);
  assert.deepEqual(coarse.snapshot(), fine.snapshot());
});
