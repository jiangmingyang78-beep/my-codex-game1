import assert from "node:assert/strict";
import test from "node:test";
import { gateStatus } from "@/features/forestEdge/sim/cavern";
import { entranceForecast } from "@/features/forestEdge/sim/guidance";
import { balance, freshForest } from "@/features/forestEdge/sim/state";
import { route } from "@/features/forestEdge/sim/terrain";
import { type Layer, geography } from "@/features/forestEdge/sim/waterState";

const layers = ["low", "high"] as const;

function uncached(state: ReturnType<typeof freshForest>, layer: Layer) {
  const path = route(state, state.player, geography.chamber[layer].bank);
  if (!path) return null;
  let { day, minute } = state;
  let night = Boolean(state.night);
  for (const _point of path) {
    minute += balance.walkMinutes;
    night ||= minute >= balance.dusk;
    if (minute >= balance.dayEnd) {
      day++;
      minute = balance.dawn;
    }
  }
  return { day, minute, night, reason: gateStatus(state, layer, day) };
}

test("cavern advice reuses only distance while time and access keep changing", () => {
  const state = freshForest();
  state.player = { x: 15, y: 9 };
  state.day = 7;
  let cutReads = 0;
  const cuts = state.cuts;
  const readingCuts = new Proxy(cuts, {
    get(target, prop, receiver) {
      if (typeof prop === "string" && /^\d+$/.test(prop)) cutReads++;
      return Reflect.get(target, prop, receiver);
    },
  });
  for (let i = 0; i < 24; i++) {
    state.minute = 960 + 10 * i;
    state.water.chamber.rope = i % 2 === 0;
    const expected = layers.map((layer) => uncached(state, layer));
    cutReads = 0;
    const current = { ...state, cuts: readingCuts };
    assert.deepEqual(
      layers.map((layer) => entranceForecast(current, layer)),
      expected,
    );
    assert.ok(
      i === 0 ? cutReads > 2 * cuts.length : cutReads === 2 * cuts.length,
    );
  }
});

test("a changed position, forest cut, fence or tide matches a fresh search", () => {
  const state = freshForest();
  const check = () => {
    for (const layer of layers)
      assert.deepEqual(entranceForecast(state, layer), uncached(state, layer));
  };
  state.player = { x: 15, y: 9 };
  const first = entranceForecast(state, "high");
  check();
  state.cuts.fill(3);
  check();
  assert.notEqual(entranceForecast(state, "high")?.minute, first?.minute);
  state.fence = true;
  check();
  state.player = { ...geography.shore.north.bed };
  for (const day of [2, 3, 4, 5, 7, 8, 10]) {
    state.day = day;
    check();
  }
  state.player = { ...geography.chamber.high.bank };
  assert.equal(entranceForecast(state, "high")?.minute, state.minute);
  check();
  state.player = { x: 0, y: 0 };
  assert.equal(entranceForecast(state, "high"), null);
  check();
});
