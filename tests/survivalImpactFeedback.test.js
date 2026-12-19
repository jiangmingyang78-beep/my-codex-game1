import assert from "node:assert/strict";
import test from "node:test";
import { PT } from "@/survival/particles.js";
import { createSurvivalEntryFeedback } from "@/survival/survivalEntryFeedback.js";
import { createSurvivalEntryFrame } from "@/survival/survivalEntryFrame.js";
import { createSurvivalEntryMovement } from "@/survival/survivalEntryMovement.js";
import { emitSurvivalParticle } from "@/survival/survivalImpactVfx.js";

function fixture() {
  const calls = [];
  const record =
    (name) =>
    (...args) =>
      calls.push([name, ...args]);
  const run = {
    phase: "play",
    mode: "survival",
    last: 1000,
    tick: 0,
    camp: { x: 5, y: 6 },
    contentId: () => "hero",
    resetCraftJob() {},
    clearPointer() {},
    resetNextWork() {},
    clearPickupNotices() {},
    clearNightThreats() {},
    clearParticles: record("clear"),
    resetCamera: record("reset"),
    clearFoliage() {},
    updateTime() {},
    renderHud() {},
    getContext() {},
    getMix() {},
    survivalWind: { sync() {} },
    survivalViews: { step: record("views") },
    update: record("update"),
    draw: record("draw"),
    inkGestureFrame: () => 0.25,
  };
  Object.assign(
    run,
    createSurvivalEntryFeedback(run),
    createSurvivalEntryMovement(run),
  );
  Object.assign(run, {
    pushParticles: record("push"),
    shockFoliage: record("foliage"),
    spawn: record("spawn"),
    stepParticles: record("particles"),
    ambientTick: record("ambient"),
    stepFoliage: record("step"),
    pushFoliageByActors: record("actors"),
  });
  run.newRun();
  calls.length = 0;
  return { run, calls };
}

test("survival impact presets preserve exact stop seconds, camera impulses and ordered VFX", () => {
  for (const [kind, stop, power, color] of [
    ["strike", 0.056, 0.47, "#ffe1a3"],
    ["finisher", 0.091, 0.67, "#ffd18e"],
    ["boss", 0.127, 0.93, "#ffd1e0"],
    ["hurt", 0.087, 0.72, "#ff8581"],
  ]) {
    const { run, calls } = fixture();
    run.impact(kind, 11, 20, 1, -0.5);
    assert.equal(run.hitStop, stop);
    assert.equal(run.trauma, power);
    assert.equal(run.impulseX, -4 * power);
    assert.equal(run.impulseY, 2 * power);
    assert.deepEqual(run.impactRings, [{ x: 11, y: 14, color, age: 0, power }]);
    assert.deepEqual(calls, [
      ["push", 11, 16, power * 0.85, 30 + power * 34],
      ["foliage", 11, 16, power, 26 + power * 30],
      [
        "spawn",
        PT.star,
        11,
        16,
        4,
        0,
        0,
        0,
        0.12,
        "#ffffff",
        kind === "hurt" ? color : "#ffe1a3",
        6 + power * 5,
        1,
        0,
        0,
        0,
        1,
      ],
    ]);
    if (kind === "hurt")
      assert.deepEqual([run.player.sqx, run.player.sqy], [1.16, 0.84]);
  }
});

test("stacked impacts keep longest stop, last impulse and all rings until expiry or restart", () => {
  const { run, calls } = fixture();
  run.impact("boss", 1, 2, 0, 1);
  run.impact("strike", 1, 2, 1, -1);
  assert.equal(run.hitStop, 0.127);
  assert.equal(run.trauma, 1);
  assert.equal(run.impulseX, -1.88);
  assert.equal(run.impulseY, 1.88);
  run.effects(0.28);
  assert.equal(run.impactRings.length, 2);
  assert.equal(run.impulseY, 1.88 * Math.exp(-0.28 * 25));
  run.effects(0.001);
  assert.equal(run.impactRings.length, 0);
  run.impact("hurt", 1, 2, 1, 1);
  calls.length = 0;
  run.newRun();
  assert.deepEqual(calls, [["clear"], ["reset"]]);
  assert.deepEqual(run.impactRings, []);
  for (const key of [
    "impulseX",
    "impulseY",
    "trauma",
    "hitStop",
    "fireClock",
    "flash",
  ])
    assert.equal(run[key], 0);
});

test("only play drains stop, before scaling the positive remainder by ink rate", (t) => {
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    "requestAnimationFrame",
  );
  Object.defineProperty(globalThis, "requestAnimationFrame", {
    configurable: true,
    value: () => {},
  });
  t.after(() => {
    if (original)
      Object.defineProperty(globalThis, "requestAnimationFrame", original);
    else Reflect.deleteProperty(globalThis, "requestAnimationFrame");
  });
  for (const reducedMotion of [true, false])
    for (const muted of [true, false]) {
      const { run, calls } = fixture();
      Object.assign(run, { reducedMotion, muted });
      const { frame } = createSurvivalEntryFrame(run);
      run.impact("strike", 10, 10, 1, 0);
      calls.length = 0;
      frame(1100);
      const remaining = 0.056 - 0.035;
      assert.equal(run.hitStop, remaining);
      assert.equal(run.trauma, 0.47 - 2.9 * 0.035);
      assert.deepEqual(calls.splice(0), [
        ["particles", 0.035],
        ["ambient", 0.035],
        ["step", 0.035],
        ["actors", 0.035],
        ["views", 35, true],
        ["draw"],
      ]);
      run.phase = "paused";
      frame(1120);
      assert.equal(run.hitStop, remaining);
      assert.equal(run.impactRings[0].age, 0.035);
      assert.deepEqual(calls.splice(0), [["draw"]]);
      run.phase = "play";
      frame(1150);
      assert.equal(run.tick, 0.035 * 0.25 + 0.03 * 0.25);
      assert.equal(run.hitStop, 0);
      assert.deepEqual(calls.slice(-3), [
        ["update", (0.03 - remaining) * 0.25],
        ["views", 30, true],
        ["draw"],
      ]);
    }
});

test("survival particles respect the splash short circuit and fallback materials", () => {
  const calls = [];
  let enabled = true;
  const run = {
    tick: 18,
    fishingSplash: {
      trigger(...args) {
        calls.push(["splash", ...args]);
        return enabled;
      },
    },
    sparks: (...args) => calls.push(["sparks", ...args]),
  };
  const bite = {
    x: 12,
    y: 30,
    payload: { kind: "fishing_bite", material: "water" },
  };
  emitSurvivalParticle(run, bite);
  enabled = false;
  emitSurvivalParticle(run, bite);
  emitSurvivalParticle(run, {
    type: "camp.ember",
    x: 7,
    y: 8,
    payload: { color: "#ffa", count: 1 },
  });
  emitSurvivalParticle(run, { x: 1, y: 3, payload: {} });
  assert.deepEqual(calls, [
    ["splash", 12, 30, 18],
    ["splash", 12, 30, 18],
    ["sparks", 12, 27, "#bfdfab", 3, "water"],
    ["sparks", 7, 5, "#ffa", 1, "ember"],
    ["sparks", 1, 0, "#bfdfab", 3, "wood"],
  ]);
});
