import assert from "node:assert/strict";
import { test } from "node:test";
import { wildlife } from "@/features/forestEdge/sim/ecology";
import {
  type ForestState,
  type Point,
  type Track,
  balance,
  freshForest,
} from "@/features/forestEdge/sim/state";

const wolf = [
  { x: 5, y: 6 },
  { x: 6, y: 7 },
  { x: 8, y: 8 },
];
const deer = [
  { x: 10, y: 9 },
  { x: 11, y: 10 },
];
const pursuit = { x: 9, y: 8 };

function legacySample(state: ForestState): Track[] {
  const night = state.night;
  if (!night) return [];
  const progress = (state.minute - balance.dusk) / balance.patrolMinutes;
  return (["wolf", "deer"] as const).flatMap((kind) => {
    const path = night[kind];
    const index = Math.min(
      path.length - 1,
      Math.max(0, Math.floor(progress * path.length)),
    );
    const position = path[index];
    if (!position) return [];
    return [
      { ...(kind === "wolf" ? (night.pursuit ?? position) : position), kind },
    ];
  });
}

test("ordered Forest Edge patrol snapshots match the original across 60 cases", () => {
  const state = freshForest();
  const initial = wildlife(state);
  assert.deepEqual(initial, []);
  assert.notEqual(wildlife(state), initial);

  const examples: { wolf: Point[]; deer: Point[]; pursuit: Point | null }[] = [
    { wolf, deer, pursuit: null },
    { wolf, deer, pursuit },
    { wolf: [], deer, pursuit },
    { wolf, deer: [], pursuit: null },
    { wolf: [], deer: [], pursuit },
  ];
  for (const paths of examples) {
    state.night = {
      ...paths,
      guard: false,
      damage: 0,
      bit: false,
      biteAt: balance.dayEnd,
    };
    for (let i = -1; i <= 10; i++) {
      state.minute = balance.dusk + (i * balance.patrolMinutes) / 8;
      const snapshot = wildlife(state);
      assert.deepEqual(snapshot, legacySample(state));
      assert.deepEqual(snapshot, wildlife(state));
      for (const animal of snapshot) {
        for (const position of [...wolf, ...deer, pursuit])
          assert.notEqual(animal, position);
      }
    }
  }
});
