import assert from "node:assert/strict";
import test from "node:test";
const original = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: {
    createElement: () => ({
      toDataURL: () => "data:image/png;base64,",
      getContext: () => ({
        fillRect() {},
        putImageData() {},
        getImageData: (_x, _y, width, height) => ({
          data: new Uint8ClampedArray(width * height * 4),
        }),
      }),
    }),
  },
});
let createHudQuickbar;
try {
  ({ createHudQuickbar } = await import("@/survival/hudQuickbar.js"));
} finally {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
}

test("The held quick slot reuses blueprint classification for both matches and misses", () => {
  let enumerations = 0;
  const source = Object.assign(Object.create({ fake: { cost: { fern: 1 } } }), {
    fence: { cost: { wood: 2 }, alternative: { stone: 1 } },
    floor: { cost: { wood: 1 } },
    kiln: { cost: { clay: 4 } },
  });
  const plans = new Proxy(source, {
    ownKeys(target) {
      enumerations++;
      return Reflect.ownKeys(target);
    },
  });
  const state = { survival: { quickbar: [null, "wood", "fern", "stone"] } };
  const ui = { activeQuickSlot: 1 };
  const { heldMaterial, placementOptions } = createHudQuickbar({
    plans,
    getState: () => state,
    quickItem: (key) => key ? { key } : undefined,
  }, ui);
  for (let i = 0; i < 24; i++) {
    for (const [slot, expected] of [[1, "wood"], [2, null], [3, "stone"], [0, null]]) {
      ui.activeQuickSlot = slot;
      assert.equal(heldMaterial(), expected);
    }
  }
  assert.equal(enumerations, 3);
  assert.deepEqual(placementOptions("wood").map(([id]) => id), ["fence", "floor"]);
  assert.deepEqual(placementOptions("stone").map(([id]) => id), ["fence"]);
  assert.deepEqual(placementOptions("fern"), []);
});
