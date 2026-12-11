import assert from "node:assert/strict";
import { test } from "node:test";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance, belt, freshForest } from "@/features/forestEdge/sim/state";
import { drawAlderlightGlowWorm } from "@/features/forestEdge/view/alderlightGlowWorm";

test("the Fern grove glow-worm draws only at night at an intact pine root", () => {
  const state = freshForest();
  const tree = belt.findIndex(({ x, y }) => x === 18 && y === 9);
  assert.ok(tree >= 0);
  const draw = (tick: number) => {
    const before = structuredClone(state);
    const pixels: unknown[] = [];
    drawAlderlightGlowWorm((...args) => pixels.push(args), state, tick);
    assert.deepEqual(state, before);
    return pixels;
  };
  assert.deepEqual(draw(0), []);
  advance(state, balance.dusk - state.minute);
  assert.ok(state.night);
  const still = draw(0);
  const bright = draw(2);
  assert.ok(still.length > 12);
  assert.equal(bright.length, still.length);
  assert.equal(bright.filter((pixel, i) => JSON.stringify(pixel) !== JSON.stringify(still[i])).length, 1);
  assert.deepEqual(draw(3.5), still);
  state.cuts[tree] = state.day;
  assert.deepEqual(draw(2), []);
});
