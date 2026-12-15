import assert from "node:assert/strict";
import test from "node:test";
import { createLightingPostFx } from "@/survival/lightingPostFx.js";

test("each halo enables smoothing only when needed, including after a reset", (t) => {
  const writes = [];
  const draws = [];
  let smoothing = true;
  const context = {
    globalAlpha: 0.7,
    get imageSmoothingEnabled() {
      return smoothing;
    },
    set imageSmoothingEnabled(value) {
      writes.push(value);
      smoothing = value;
    },
    drawImage(_sprite, ...coordinates) {
      draws.push([smoothing, this.globalAlpha, ...coordinates]);
    },
  };
  const surface = {
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => surface }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  });

  const { radial } = createLightingPostFx({
    canvas: {},
    ctx: context,
    getLighting: () => ({}),
  });
  const color = [8, 14, 27];
  for (let i = 0; i < 24; i++) radial(context, 16, 12, 8, color, 0.5);
  assert.deepEqual(writes, []);
  smoothing = false;
  radial(context, -100, 12, 8, color, 0.5);
  assert.equal(smoothing, false);
  radial(context, 16, 12, 8, color, 0.5);
  assert.deepEqual(writes, [true]);
  assert.equal(context.globalAlpha, 0.7);
  assert.equal(draws.length, 25);
  assert.ok(draws.every((draw) => draw.join(",") === "true,0.35,8,4,16,16"));
});
