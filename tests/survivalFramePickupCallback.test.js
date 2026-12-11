import assert from "node:assert/strict";
import test from "node:test";

const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
const ctx = {
  fillRect() {},
  drawImage() {},
  putImageData() {},
  getImageData(_x, _y, w, h) {
    return { data: new Uint8ClampedArray(w * h * 4) };
  },
};
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: { createElement: () => ({ getContext: () => ctx }) },
});
let createRendererFrameActors;
let itemArt;
try {
  ({ createRendererFrameActors } = await import(
    "@/survival/rendererFrameActors.js"
  ));
  ({ itemArt } = await import("@/survival/itemSprites.js"));
} finally {
  if (previous) Object.defineProperty(globalThis, "document", previous);
  else Reflect.deleteProperty(globalThis, "document");
}

test("the exact pickup paint sequence shares one callback across 24 draws", () => {
  const callbacks = new Set();
  const drawn = [];
  const phases = [];
  let frame = 0;
  const renderer = createRendererFrameActors(
    {
      survivalViews: {
        drawPickups(callback) {
          callbacks.add(callback);
          phases.push("pickup");
          if (frame % 3 === 0) callback("berry", frame, 11);
          if (frame % 5 === 0) callback("wood", frame + 1, 12);
        },
      },
      drawParticles() {
        phases.push("particles");
      },
      drawArrows() {
        phases.push("arrows");
      },
    },
    {
      addSurvivalActors() {},
      hero() {
        phases.push("hero");
      },
      squashed(_x, _y, _width, _height, render) {
        render();
      },
      sprite(art, x, y) {
        drawn.push([art, x, y]);
      },
      drawEnemyThreats() {
        phases.push("threats");
      },
    },
  );
  const wanted = [];
  for (; frame < 24; frame++) {
    renderer.drawFrameActors([], [], "survival", { age: 0 }, { x: 8, y: 8 }, 0);
    if (frame % 3 === 0) wanted.push([itemArt.berry, frame, 11]);
    if (frame % 5 === 0) wanted.push([itemArt.wood, frame + 1, 12]);
  }
  assert.equal(callbacks.size, 1);
  assert.deepEqual(drawn, wanted);
  assert.deepEqual(
    phases,
    Array.from({ length: 24 }, () => [
      "hero",
      "pickup",
      "arrows",
      "threats",
      "particles",
    ]).flat(),
  );
});
