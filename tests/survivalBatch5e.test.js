import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function testCanvas() {
  return {
    toDataURL: () => "data:image/png;base64,",
    getContext: () => ({
      fillRect() {},
      putImageData() {},
      getImageData: (_x, _y, width, height) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
    }),
  };
}
const original = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: { createElement: testCanvas },
});
let frameModule;
try {
  frameModule = await import("@/survival/survivalEntryFrame.js");
} finally {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
}

test("5E keeps a side-effect-only main entry and the frame phase/order contract", (t) => {
  const main = readFileSync("src/frontend/src/survival/main.js", "utf8");
  assert.doesNotMatch(main, /^\s*export\b/m);
  const calls = [];
  const raf = Object.getOwnPropertyDescriptor(
    globalThis,
    "requestAnimationFrame",
  );
  Object.defineProperty(globalThis, "requestAnimationFrame", {
    configurable: true,
    value: (cb) => calls.push(["queue", cb]),
  });
  t.after(() => {
    if (raf) Object.defineProperty(globalThis, "requestAnimationFrame", raf);
    else Reflect.deleteProperty(globalThis, "requestAnimationFrame");
  });
  const run = {
    mode: "survival",
    phase: "play",
    last: 1000,
    clock: 0,
    tick: 0,
    hitStop: 0.01,
    survival: null,
    effects: (dt) => calls.push(["effects", dt]),
    update: (dt) => calls.push(["update", dt]),
    survivalViews: {
      step: (dt, playing) => calls.push(["views", dt, playing]),
    },
    survivalWind: {
      sync: (ctx, mix, wind) => calls.push(["wind", ctx, mix, wind]),
    },
    getContext: () => "ctx",
    getMix: () => "mix",
    getCraftJob: () => true,
    $: () => ({ open: true }),
    advanceCraft: (dt) => calls.push(["craft", dt]),
    draw: () => calls.push(["draw"]),
    player: { x: -17, y: 72, dx: -1, dy: 0 },
    seededWorld: {
      advanceChunkStream: (x, y, dx, dy) => calls.push(["prefetch", x, y, dx, dy]),
    },
  };
  const { frame } = frameModule.createSurvivalEntryFrame(run);
  frame(1100);
  assert.equal(run.hitStop, 0);
  assert.equal(run.frameDt, 0.035);
  assert.equal(run.tick, 0.035);
  assert.deepEqual(calls, [
    ["effects", 0.035],
    ["update", 0.035 - 0.01],
    ["views", 35, true],
    ["wind", "ctx", "mix", 0],
    ["draw"],
    ["prefetch", -2, 4, -1, 0],
    ["queue", frame],
  ]);
  calls.length = 0;
  run.phase = "pack";
  frame(1120);
  assert.equal(run.tick, 0.035);
  assert.deepEqual(calls, [
    ["craft", 0.02],
    ["wind", "ctx", "mix", 0],
    ["draw"],
    ["queue", frame],
  ]);
  calls.length = 0;
  run.phase = "paused";
  frame(1140);
  assert.deepEqual(calls, [
    ["wind", "ctx", "mix", 0],
    ["draw"],
    ["queue", frame],
  ]);
});
