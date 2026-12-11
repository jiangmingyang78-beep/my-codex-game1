import assert from "node:assert/strict";
import { test } from "node:test";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance, freshForest } from "@/features/forestEdge/sim/state";
import { drawBerryHoverfly } from "@/features/forestEdge/view/berryHoverfly";

test("Amberback Hoverfly draws only by day over a growing berry patch", () => {
  const state = freshForest();
  const pixels = new Map<string, string>();
  const rect = (color: string, x: number, y: number) =>
    void pixels.set(`${x},${y}`, color);
  drawBerryHoverfly(rect, state, 0);
  assert.equal(pixels.size, 0);

  state.plants.berry.age = 1;
  const before = JSON.stringify(state);
  drawBerryHoverfly(rect, state, 0);
  assert.equal(pixels.get("383,139"), "#f5b766");
  const rest = [...pixels];
  pixels.clear();
  drawBerryHoverfly(rect, state, 0.5);
  assert.equal(pixels.get("387,138"), "#f5b766");
  assert.notDeepEqual([...pixels], rest);
  assert.equal(JSON.stringify(state), before);

  advance(state, balance.dusk - state.minute);
  pixels.clear();
  drawBerryHoverfly(rect, state, 0);
  assert.equal(pixels.size, 0);
});
