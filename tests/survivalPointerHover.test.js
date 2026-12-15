import assert from "node:assert/strict";
import test from "node:test";
import { bindInputPointer } from "@/survival/inputPointer.js";

test("idle hover reuses one point, but active aim keeps separate samples", (t) => {
  const canvas = new EventTarget();
  const win = new EventTarget();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    value: win,
    configurable: true,
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  });

  let press = null;
  let mouse = null;
  const hoverPoints = new Set();
  const effects = [];
  bindInputPointer({
    canvas,
    getState: () => ({ mode: "survival", phase: "play", tick: 5 }),
    setInteractionBuffered: (value) => effects.push(value),
    heldTool: () => "hand",
    canvasTile: (x, y) => ({ x, y }),
    tappedTerrainAction: () => "gather",
    getCraftJob: () => null,
    getPointerPress: () => press,
    setPointerPress: (next) => {
      press = next;
    },
    setMousePosition: (next) => {
      mouse = next;
      if (next) hoverPoints.add(next);
    },
    setPointerSelection: (cell, action) => effects.push([cell, action]),
    refreshCrossModeUnlocks() {},
  });

  function pointer(type, x, y, options = {}, target = canvas) {
    target.dispatchEvent(
      Object.assign(new Event(type), {
        pointerType: "mouse",
        pointerId: 1,
        button: 0,
        buttons: 0,
        clientX: x,
        clientY: y,
        ...options,
      }),
    );
  }

  for (let i = 0; i < 24; i++) {
    pointer("pointermove", i, i + 1);
    assert.deepEqual(mouse, { x: i, y: i + 1 });
  }
  const distinct = hoverPoints.size;
  pointer("pointerdown", 30, 31, { buttons: 1 });
  const first = press.position;
  pointer("pointermove", 32, 33, { buttons: 1 });
  const moved = press.position;
  assert.notEqual(moved, first);
  assert.deepEqual(first, { x: 30, y: 31 });
  assert.deepEqual(moved, mouse);
  pointer("pointermove", 40, 41, { pointerId: 2, pointerType: "pen" });
  assert.deepEqual(mouse, { x: 40, y: 41 });
  assert.equal(press.position, moved);
  assert.deepEqual(moved, { x: 32, y: 33 });
  pointer("pointerup", 34, 35, {}, win);
  assert.equal(press, null);
  assert.deepEqual(effects, [[{ x: 34, y: 35 }, "gather"], true]);
  pointer("pointerleave", 0, 0);
  assert.equal(mouse, null);

  pointer("pointerdown", 55, 56, { pointerId: 8, pointerType: "touch" });
  const touch = press.position;
  pointer("pointermove", 57, 58, { pointerId: 8, pointerType: "touch" });
  assert.notEqual(press.position, touch);
  assert.deepEqual(touch, { x: 55, y: 56 });
  assert.deepEqual(press.position, { x: 57, y: 58 });
  assert.equal(mouse, null);
  pointer("pointercancel", 0, 0, { pointerId: 8, pointerType: "touch" }, win);
  assert.equal(press, null);

  assert.equal(distinct, 1);
});
