import assert from "node:assert/strict";
import { test } from "node:test";
import { freshForest } from "@/features/forestEdge/sim/state";
import { drawSiltcrownCrane } from "@/features/forestEdge/view/siltcrownCrane";

test("siltcrown crane keeps its feet fixed between poses and only forages on the exposed south shoal by day", () => {
  const state = freshForest();
  const paint = (tick: number) => {
    const painted: [string, number, number][] = [];
    drawSiltcrownCrane((color, x, y) => painted.push([color, x, y]), state, tick);
    return painted;
  };
  assert.deepEqual(paint(0), []);
  state.day = 4;
  const watch = paint(0);
  const probe = paint(2.5);
  assert.ok(watch.length > 35);
  assert.ok(probe.length > 35);
  assert.notDeepEqual(watch, probe);
  assert.deepEqual(watch.filter((p) => p[2] === 312), probe.filter((p) => p[2] === 312));
  assert.deepEqual(paint(5), watch);
  state.night = {
    wolf: [], deer: [], guard: false, damage: 0, bit: false,
    biteAt: 0, pursuit: null,
  };
  assert.deepEqual(paint(2.5), []);
  state.night = null;
  state.day = 7;
  assert.deepEqual(paint(0), []);
});
