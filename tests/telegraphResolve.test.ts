import assert from "node:assert/strict";
import test from "node:test";
import type { EnemyDef } from "@/core/dataTypes";
import type { EnemyState } from "@/core/types";
import { COMBAT_FEEL_PRESETS } from "@/game/feedback/combatFeelPresets";
import { TelegraphFrame } from "@/game/feedback/telegraphResolve";

const opts = {
  ...COMBAT_FEEL_PRESETS.telegraph,
  windupTimerMode: "remaining",
  commitWindowSec: 0.1,
  lineWidthPx: 4,
} as const;
const view = { width: 160, height: 120 };
const hero = { x: 0, y: 0 };
const enemy = {
  enemyId: "frost_rat",
  x: -100,
  y: 10,
  aimX: 12,
  aimY: 24,
  phaseSec: 0.5,
} as EnemyState;
const ranged = {
  seedType: "ranged_telegraph",
  attack: { windupSec: 1, preferredTiles: 5 },
} as EnemyDef;

test("offscreen projectile spans the aim point while a phase override centers its AoE on target", () => {
  const boxes: number[][] = [];
  const frame = new TelegraphFrame(opts, (_view, ...box) => {
    boxes.push(box);
    return true;
  });
  frame.begin();
  assert.equal(frame.resolve("a", enemy, ranged, 1, 10, hero, view), true);
  assert.equal(frame.move.kind, "projectile");
  assert.equal(frame.progress, 0.5);
  const phase = {
    ...ranged,
    phases: [
      { overrides: { attack: { mode: "aoe", radiusTiles: 2, windupSec: 2 } } },
    ],
  } as EnemyDef;
  assert.equal(frame.resolve("a", enemy, phase, 1, 10, hero, view), true);
  assert.equal(frame.move.kind, "aoe");
  assert.equal(frame.progress, 0.75);
  assert.deepEqual(boxes, [
    [-100, 12, 10, 24, 58],
    [12, 12, 24, 24, 28],
  ]);
});

test("the thirteenth ordinary tell is culled but a nearby commit at the threshold paints last", () => {
  const frame = new TelegraphFrame(opts, () => true);
  frame.begin();
  for (let i = 0; i < 12; i++)
    assert.equal(
      frame.resolve(String(i), enemy, ranged, 1, 10, hero, view),
      true,
    );
  assert.equal(frame.resolve("extra", enemy, ranged, 1, 10, hero, view), false);
  const near = { ...enemy, phaseSec: 0.1, aimX: 70, aimY: 0 };
  assert.equal(frame.resolve("near", near, ranged, 1, 10, hero, view), false);
  frame.resolve("far", { ...near, aimX: 71 }, ranged, 1, 10, hero, view);
  assert.equal(frame.commitCount, 1);
  const slot = frame.commits[0];
  assert.equal(slot.id, "near");
  assert.equal(slot.progress, 0.9);
  frame.begin();
  assert.equal(frame.commitCount, 0);
  assert.equal(frame.resolve("reset", enemy, ranged, 1, 10, hero, view), true);
  frame.resolve("reuse", near, ranged, 1, 10, hero, view);
  assert.equal(frame.commits[0], slot);
  assert.equal(slot.id, "reuse");
});

test("zero-size viewport bypasses culling and elapsed windup clamps at both ends", () => {
  const frame = new TelegraphFrame(
    { ...opts, windupTimerMode: "elapsed" },
    () => assert.fail("unexpected cull"),
  );
  const empty = { ...view, width: 0 };
  assert.equal(
    frame.resolve(
      "early",
      { ...enemy, phaseSec: -1 },
      ranged,
      1,
      10,
      hero,
      empty,
    ),
    true,
  );
  assert.equal(frame.progress, 0);
  frame.resolve("late", { ...enemy, phaseSec: 2 }, ranged, 1, 10, hero, empty);
  assert.equal(frame.commits[0].progress, 1);
});
