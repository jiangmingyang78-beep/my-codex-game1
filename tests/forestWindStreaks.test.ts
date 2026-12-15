import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePlan } from "@/features/forestEdge/sim/commands";
import { scentAt, wind } from "@/features/forestEdge/sim/ecology";
import {
  type ForestState,
  balance,
  freshForest,
  landmarks,
} from "@/features/forestEdge/sim/state";
import { makeDetails } from "@/features/forestEdge/view/mapDetails";
import { rand, tileSize } from "@/features/forestEdge/view/pixelArt";

type Fill = [color: string, x: number, y: number, w: number, h: number];

function oldFrame(state: ForestState, tick: number): Fill[] {
  const { dx, dy } = wind(state);
  const fills: Fill[] = [];
  for (let x = 13; x <= 25; x++) {
    const y = 11 + (x % 2);
    const X = x * tileSize + Math.floor(rand(x, y, 260) * 8);
    const Y = y * tileSize + 5;
    const strong =
      scentAt(state, { x: x - dx * 4, y: y - dy * 4 }, { x, y }) >= 11;
    const sway = Math.floor(tick * (strong ? 5 : 2) + x) % 3;
    fills.push(
      ["#8d9a60", X, Y, 1, 3],
      ["#b3b775", X + dx * (sway + 1), Y + (dy ? sway - 1 : -1), strong ? 4 : 2, 1],
    );
    if (strong && x % 3 === 0)
      fills.push(["#b6b986", X + dx * (4 + sway), Y - 4 + dy * sway, 2, 1]);
  }
  return fills;
}

test("Forest Edge reuses wind strength for frame-only changes, not new snapshots", () => {
  const state = freshForest();
  state.player = landmarks.board;
  assert.ok(choosePlan(state, "window"));
  const closed = freshForest();
  const cleared = structuredClone(state);
  const north = { ...cleared, day: 3, minute: balance.dusk - 1 };
  const south = { ...north, minute: balance.dusk };
  assert.notDeepEqual(oldFrame(closed, 0), oldFrame(cleared, 0));
  assert.notDeepEqual(oldFrame(north, 0.25), oldFrame(south, 0.25));

  let reads = 0;
  const calls: Fill[] = [];
  const { windStreaks } = makeDetails((color, x, y, w, h = 1) => {
    calls.push([color, x, y, w, h]);
  });
  for (const source of [closed, cleared, north, south]) {
    const snapshot = {
      ...source,
      cuts: new Proxy(source.cuts, {
        get(target, key, receiver) {
          if (typeof key === "string" && /^\d+$/.test(key)) reads++;
          return Reflect.get(target, key, receiver);
        },
      }),
    };
    const start = reads;
    const expectedReads = 13 * source.cuts.length;
    for (let i = 0; i < 24; i++) {
      const tick = i / 8;
      windStreaks(snapshot, tick);
      assert.deepEqual(calls.splice(0), oldFrame(source, tick));
      assert.equal(reads - start, expectedReads);
    }
  }
});
