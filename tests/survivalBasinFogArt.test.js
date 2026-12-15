import assert from "node:assert/strict";
import test from "node:test";
import { createBasinFogArt } from "@/survival/basinFogArt.js";

test("basin fog prefers center, upper, then lower mud and reuses its strip", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  let textures = 0;
  const texture = {
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      scale() {},
      fillRect() {},
    }),
  };
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        textures++;
        return texture;
      },
    },
  });
  try {
    const mud = new Set([
      "-2,0",
      "-2,-1",
      "-2,1",
      "-1,-1",
      "-1,1",
      "0,0",
      "1,1",
    ]);
    const probes = [];
    const seededWorld = {
      getTileMeta(x, y) {
        const key = [x, y].join(",");
        probes.push(key);
        return { biomeId: 2, material: mud.has(key) ? "mud" : "water" };
      },
    };
    const draws = [];
    const draw = createBasinFogArt(
      { drawImage: (...args) => draws.push(args) },
      (x, y) => (x === 0 && y === 1 ? 5 : 4),
      () => ({ floor: 4 }),
    );
    const state = {
      seededWorld,
      player: { x: 8, y: 8 },
      camera: { x: 1_000, y: 0 },
    };
    draw(state);
    assert.deepEqual(probes.slice(-10), [
      "-2,0",
      "-1,0",
      "-1,-1",
      "0,0",
      "1,0",
      "1,-1",
      "1,1",
      "2,0",
      "2,-1",
      "2,1",
    ]);
    assert.equal(textures, 0);
    assert.deepEqual(draws, []);
    const probeCount = probes.length;
    state.camera.x = -100;
    draw(state);
    assert.deepEqual(draws, [
      [texture, 0, 0, 16, 12, -32, 4, 16, 12],
      [texture, 16, 0, 16, 12, -16, -12, 16, 12],
      [texture, 32, 0, 16, 12, 0, 4, 16, 12],
      [texture, 48, 0, 16, 12, 16, 20, 16, 12],
    ]);
    assert.equal(probes.length, probeCount);
    const otherWorld = { ...seededWorld };
    draw({ ...state, seededWorld: otherWorld });
    assert.equal(probes.length, probeCount * 2);
    assert.equal(textures, 1);
    assert.deepEqual(draws.slice(4), draws.slice(0, 4));
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
