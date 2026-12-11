import assert from "node:assert/strict";
import { test } from "node:test";
import { createParticleRenderer } from "../src/frontend/src/survival/particleRender.js";

function canvas() {
  const calls = [];
  const stack = [];
  const ctx = {
    imageSmoothingEnabled: false,
    globalCompositeOperation: "source-over",
    globalAlpha: 0.75,
    save() {
      const { imageSmoothingEnabled, globalCompositeOperation, globalAlpha } =
        this;
      stack.push({
        imageSmoothingEnabled,
        globalCompositeOperation,
        globalAlpha,
      });
      calls.push(["save"]);
    },
    restore() {
      assert(stack.length > 0);
      Object.assign(this, stack.pop());
      calls.push(["restore"]);
    },
    drawImage(image, ...bounds) {
      calls.push([
        image,
        this.globalCompositeOperation,
        this.imageSmoothingEnabled,
        this.globalAlpha,
        ...bounds,
      ]);
    },
  };
  const { drawParticleGlows, drawParticles } = createParticleRenderer({ ctx });
  return { calls, ctx, drawParticleGlows, drawParticles };
}

const visible = {
  x: 12,
  y: 9,
  z: 2,
  life: 0.5,
  dur: 1,
  glow: 1,
  gs: "first",
  s0: 0,
  s1: 0,
  type: -1,
};

test("Repeated empty and rejected highlights do not change canvas state", () => {
  const { calls, ctx, drawParticles } = canvas();
  for (let i = 0; i < 24; i++) {
    drawParticles([], true);
    drawParticles(
      [
        { ...visible, glow: 0 },
        { ...visible, gs: null },
        { ...visible, life: 0 },
      ],
      true,
    );
  }
  assert.deepEqual(calls, []);
  assert.equal(ctx.imageSmoothingEnabled, false);
  assert.equal(ctx.globalCompositeOperation, "source-over");
  assert.equal(ctx.globalAlpha, 0.75);
});

test("Drawable highlights retain their order, opacity, blending and one save scope", () => {
  const { calls, ctx, drawParticleGlows } = canvas();
  drawParticleGlows([
    { ...visible, life: 0 },
    visible,
    { ...visible, glow: 0 },
    { ...visible, gs: "second", x: 15, glow: 0.5 },
  ]);
  assert.deepEqual(calls, [
    ["save"],
    ["first", "lighter", true, 0.8, 10, 5, 5, 5],
    ["second", "lighter", true, 0.4, 13, 5, 5, 5],
    ["restore"],
  ]);
  assert.equal(ctx.imageSmoothingEnabled, false);
  assert.equal(ctx.globalCompositeOperation, "source-over");
  assert.equal(ctx.globalAlpha, 0.75);
});
