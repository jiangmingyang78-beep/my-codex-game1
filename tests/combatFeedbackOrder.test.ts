import assert from "node:assert/strict";
import test from "node:test";
import { EVT, makeEvent } from "@/core/events";
import { JuiceBus } from "@/game/feedback/juiceBus";
import { presentEvents } from "@/game/session/eventFeedback";
import { getTestSystems } from "./fixtures/testFactories";

const hit = makeEvent(EVT.hit, 1, 2, { kind: "slash", damage: 5 });
const guard = makeEvent(EVT.bossStaggered, 1, 2);
const strike = makeEvent(EVT.COMBAT_RIPOSTE_STRIKE, 1, 2);
const armed = (elements: string[]) =>
  makeEvent(EVT.COMBAT_RIPOSTE_ARMED, 1, 2, { elements });

function record() {
  const log: unknown[] = [];
  const bus = new JuiceBus(
    { triggerImpact: (ms, shake, zoom, immediate = false) =>
      log.push([ms, shake.durationMs, shake.intensity, zoom, immediate]) },
    e => log.push([e.type, e.payload.kind, e.payload.count]),
    sound => log.push(sound),
  );
  return { log, send: (...events: typeof hit[]) => presentEvents(events, getTestSystems(), bus) };
}

test("one hit sound per output, guard last even before a riposte", () => {
  const { log, send } = record();
  send(guard, hit, hit, strike, makeEvent(EVT.hit, 1, 2, { kind: "hurt" }), armed([]));
  send(hit);
  assert.deepEqual(log, [
    "hit", "riposteClang", [65, 95, 0.0042, 0.035, false], [EVT.hit, "guard", undefined],
    "riposteClang", [60, 95, 0.0042, 0.06, true], [EVT.hit, "guard", undefined],
    "guard_break", [125, 170, 0.008, 0.05, true], [EVT.hit, "guard", 24], "hit",
  ]);
});

test("element burst order, adventure strike and plain arming", () => {
  const { log, send } = record();
  send(armed(["water", "scorched", "ice"]),
    makeEvent(strike.type, 1, 2, { adventure: true }), makeEvent(EVT.COMBAT_RIPOSTE_ARMED));
  assert.deepEqual(log, [
    "riposteClang", [60, 95, 0.0042, 0.06, true],
    "iceShatter", [EVT.collected, undefined, 15], "torchFlare",
    [EVT.hit, "finisher", undefined], ["element.steam", undefined, 16],
    "riposte_strike", "riposte_arm",
  ]);
});

test("no audio device or particle sink is required for impacts", () => {
  const stops: number[] = [];
  presentEvents([guard, strike, armed(["ice"])], getTestSystems(),
    new JuiceBus({ triggerImpact: ms => stops.push(ms) }));
  assert.deepEqual(stops, [65, 60, 125]);
});

test("missing cues and failed audio cannot cancel synchronous combat impact", t => {
  const warn = t.mock.method(console, "warn", () => {});
  const stops: number[] = [];
  const bus = new JuiceBus(
    { triggerImpact: ms => stops.push(ms) },
    undefined,
    () => { throw new Error("unavailable adapter"); },
  );
  bus.dispatchEvent(guard);
  presentEvents([hit, strike, armed([]), guard], getTestSystems(), bus);
  assert.deepEqual(stops, [125, 65, 60, 125]);
  assert.equal(warn.mock.callCount(), 4);
});
