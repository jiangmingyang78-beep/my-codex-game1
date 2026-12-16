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
  const { drawParticleGlows, drawParticles } = createParticleRenderer({
    ctx,
    rect: (...args) => calls.push(["rect", ctx.globalAlpha, ...args]),
  });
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

test("Body and glow reuse the same lifetime fraction for size, ramp and alpha", () => {
  const { calls, drawParticles } = canvas();
  let lifeReads = 0;
  let durationReads = 0;
  const chip = {
    ...visible,
    type: 0,
    ramp: Array.from({ length: 8 }, (_, i) => "ramp-" + i),
    get life() {
      lifeReads++;
      return 0.5;
    },
    get dur() {
      durationReads++;
      return 1;
    },
  };
  for (let i = 0; i < 24; i++) {
    drawParticles([chip]);
    drawParticles([chip], true);
    assert.deepEqual(calls.splice(0), [
      ["rect", 1, "ramp-4", 12, 7, 1, 1],
      ["save"],
      ["first", "lighter", true, 0.8, 10, 5, 5, 5],
      ["restore"],
    ]);
  }
  assert.equal(lifeReads, 48);
  assert.equal(durationReads, 48);
});

test("Particle ramp and radial caches reuse output without mixing speeds or sizes", () => {
  const renderer = createParticleRenderer({ ctx: {}, rect() {} });
  const prior = Object.getOwnPropertyDescriptor(globalThis, "document");
  const sprites = [];
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        const stops = [];
        const sprite = {
          stops,
          getContext: () => ({
            fillRect() {},
            createRadialGradient: () => ({
              addColorStop: (...stop) => stops.push(stop),
            }),
          }),
        };
        sprites.push(sprite);
        return sprite;
      },
    },
  });
  try {
    const color = "#305070";
    const ramp = renderer.colorRamp(color, "#ffccbb");
    assert.equal(ramp[0], "rgb(48,80,112)");
    assert.equal(ramp[7], "rgb(255,204,187)");
    assert.notEqual(ramp, renderer.colorRamp("#ffccbb", color));
    const glow = renderer.spriteFor(6, color, 1);
    const soft = renderer.spriteFor(3, color, 0);
    assert.equal(glow.width, 32);
    assert.equal(soft.width, 24);
    assert.equal(glow.stops[0][1], "rgba(48,80,112,1)");
    assert.equal(soft.stops[0][1], "rgba(48,80,112,0.9)");
    for (let n = 0; n < 48; n++) {
      assert.equal(renderer.colorRamp(color, "#ffccbb"), ramp);
      assert.equal(renderer.spriteFor(6, color, 0.5), glow);
      assert.equal(renderer.spriteFor(5, color, 0), soft);
      assert.equal(renderer.spriteFor(0, color, 0), null);
    }
    assert.equal(sprites.length, 2);
  } finally {
    if (prior) Object.defineProperty(globalThis, "document", prior);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
