import assert from "node:assert/strict";
import test from "node:test";
import { createLightingPostFx } from "@/survival/lightingPostFx.js";

test("The bloom surface keeps stable Canvas state and restores it after a reset", (t) => {
  const backing = {
    globalCompositeOperation: "source-over",
    imageSmoothingEnabled: true,
    filter: "none",
  };
  const settings = [];
  const frames = [];
  const writes = [];
  const bloom = new Proxy(backing, {
    get(target, key, receiver) {
      if (key === "drawImage") {
        return (_canvas, ...bounds) => {
          settings.push({ ...target });
          frames.push(bounds);
        };
      }
      return Reflect.get(target, key, receiver);
    },
    set(target, key, value) {
      writes.push(key);
      return Reflect.set(target, key, value);
    },
  });
  const ctx = { save() {}, restore() {}, drawImage() {}, fillRect() {} };
  const vignette = {
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
  };
  const contexts = [bloom, vignette];
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => contexts.shift() }) },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  });

  const { postProcess } = createLightingPostFx({
    ctx,
    canvas: {},
    getLighting: () => ({ ambient: [140, 140, 140], sky: [95, 85, 90] }),
  });
  postProcess();
  assert.deepEqual(writes.splice(0), ["globalCompositeOperation", "filter"]);
  for (let i = 0; i < 24; i++) postProcess();
  assert.deepEqual(writes, []);
  Object.assign(backing, {
    globalCompositeOperation: "source-over",
    imageSmoothingEnabled: false,
    filter: "none",
  });
  postProcess();
  assert.deepEqual(writes, ["globalCompositeOperation", "imageSmoothingEnabled", "filter"]);
  assert.deepEqual(frames, Array.from({ length: 26 }, () => [0, 0, 96, 56]));
  assert.deepEqual(settings, Array.from({ length: 26 }, () => ({
    globalCompositeOperation: "copy",
    imageSmoothingEnabled: true,
    filter: "brightness(.7) contrast(2.4) blur(.6px)",
  })));
});
