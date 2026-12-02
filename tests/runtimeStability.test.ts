import assert from "node:assert/strict";
import test from "node:test";
import { safeFrameDelta } from "@/game/runtime/frameDelta";
import { bindPageLifecycle } from "@/game/runtime/pageLifecycle";
import { checkBudget, measureBundle } from "../scripts/check-bundle-budget.mjs";

test("frame guard preserves normal timing and bounds stalls/non-finite input", () => {
  for (const ms of [0, 8.333, 16.667, 33.333, 50]) assert.equal(safeFrameDelta(ms), ms);
  for (const ms of [51, 500, 60_000]) assert.equal(safeFrameDelta(ms), 50);
  for (const ms of [-10, NaN, Infinity]) assert.equal(safeFrameDelta(ms), 0);
});

test("overlapping lifecycle reasons gate simulation/audio and cleanup removes listeners", async () => {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = new EventTarget();
  const canvas = new EventTarget();
  const audio = Object.assign(new EventTarget(), {
    state: "running",
    suspend() { this.state = "suspended"; return Promise.resolve(); },
    resume() { this.state = "running"; this.dispatchEvent(new Event("statechange")); return Promise.resolve(); },
  });
  let suspends = 0;
  let resumes = 0;
  let gestures = 0;
  Object.defineProperty(globalThis, "document", { configurable: true, value: doc });
  Object.defineProperty(globalThis, "window", { configurable: true, value: win });
  try {
    const life = bindPageLifecycle({
      canvas: canvas as HTMLCanvasElement,
      suspend: () => { suspends++; }, resume: () => { resumes++; },
      audioContexts: () => [audio as AudioContext],
      unlockAudio: () => { gestures++; }, rendererOwnsRestore: true,
    });
    win.dispatchEvent(new Event("pointerdown"));
    assert.equal(gestures, 1);
    const lost = new Event("webglcontextlost", { cancelable: true });
    canvas.dispatchEvent(lost);
    assert.equal(lost.defaultPrevented, true);
    assert.equal(audio.state, "suspended");
    // A pending browser/Phaser unlock finishes after the hidden-state guard ran.
    await audio.resume();
    assert.equal(audio.state, "suspended");
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    win.dispatchEvent(new Event("pagehide"));
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    assert.equal(resumes, 0); // wait for Phaser resource reconstruction
    life.rendererRestored();
    doc.hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    assert.equal(resumes, 0); // still in BFCache
    win.dispatchEvent(new Event("keydown"));
    assert.equal(gestures, 1);
    win.dispatchEvent(new Event("pageshow"));
    assert.equal(suspends, 1);
    assert.equal(resumes, 1);
    assert.equal(audio.state, "running");
    life.dispose();
    win.dispatchEvent(new Event("pagehide"));
    win.dispatchEvent(new Event("pointerdown"));
    assert.equal(suspends, 1);
    assert.equal(gestures, 1);
    await Promise.resolve();
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("bundle ratchet rejects either budget increase and missing build", () => {
  const limit = { totalGzipBytes: 100, maxJsGzipBytes: 50 };
  checkBudget({ totalGzipBytes: 100, maxJsGzipBytes: 50 }, limit, "test");
  assert.throws(() => checkBudget({ totalGzipBytes: 101, maxJsGzipBytes: 40 }, limit, "test"), /totalGzipBytes/);
  assert.throws(() => checkBudget({ totalGzipBytes: 90, maxJsGzipBytes: 51 }, limit, "test"), /maxJsGzipBytes/);
  assert.throws(() => checkBudget(limit, { totalGzipBytes: NaN, maxJsGzipBytes: 50 }, "test"), /Invalid/);
  assert.throws(() => measureBundle("tests/e2e"), /No built JavaScript/);
});
