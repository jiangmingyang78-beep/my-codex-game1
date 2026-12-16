import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

const createRenderer = await (async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        return {
          getContext: () => ({
            fillRect() {},
            getImageData: (_x, _y, width, height) => ({
              data: new Uint8ClampedArray(width * height * 4),
            }),
            putImageData() {},
          }),
        };
      },
    },
  });
  try {
    const { createRendererHeroTools } = await import(
      "@/survival/rendererHeroTools.js"
    );
    return createRendererHeroTools;
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
})();

const tools = [
  "hand",
  "worn",
  "bow",
  "axe",
  "pick",
  "hoe",
  "hammer",
  "copperPick",
  "spear",
  "dagger",
  "sword",
  "emberBlade",
  "pan",
  "can",
];

test("Survival held tools preserve the exact ordered paint calls for 112 poses", () => {
  const calls = [];
  const { heldWeapon } = createRenderer(
    {},
    {
      rect: (color, x, y, w, h) =>
        calls.push([color, Math.round(x), Math.round(y), w, h]),
    },
  );
  const hashes = [];
  for (const tool of tools) {
    for (const side of [-1, 1]) {
      for (const angle of [-0.8, 0, 0.4, Math.PI / 2]) {
        calls.length = 0;
        heldWeapon(tool, 88.5, 253.125, side, angle);
        hashes.push([tool, side, angle, calls.slice()]);
      }
    }
  }
  const digest = createHash("sha256")
    .update(JSON.stringify(hashes))
    .digest("hex");
  assert.equal(hashes.length, 112);
  assert.equal(
    digest,
    "2c041f7302cb4515d79029b28c64d43ea99a4aa3e071823a2866a27d084faec1",
  );
});

test("repeated axe paints share a single work-tool lookup list", () => {
  const { heldWeapon } = createRenderer({}, { rect() {} });
  const original = Array.prototype.includes;
  const lists = new Set();
  Array.prototype.includes = function (...args) {
    if (this.length === 5 && this[0] === "axe" && this[4] === "copperPick") {
      lists.add(this);
    }
    return Reflect.apply(original, this, args);
  };
  try {
    for (let i = 0; i < 24; i++) heldWeapon("axe", 88, 253, 1, i / 24);
  } finally {
    Array.prototype.includes = original;
  }
  assert.equal(lists.size, 1);
});

test("an unchanged Survival tool angle reuses its trig pair", ({ mock }) => {
  const { heldWeapon } = createRenderer({}, { rect() {} });
  const cos = mock.method(Math, "cos");
  const sin = mock.method(Math, "sin");
  try {
    for (let frame = 0; frame < 24; frame++) {
      heldWeapon(frame % 2 ? "axe" : "can", 88 + frame, 253, 1, 0);
    }
    assert.equal(cos.mock.callCount(), 1);
    assert.equal(sin.mock.callCount(), 1);

    for (const angle of [-0, 0, 0.3, -0.4]) {
      heldWeapon("axe", 110, 253, -1, angle);
    }
    const secondRenderer = createRenderer({}, { rect() {} });
    secondRenderer.heldWeapon("axe", 110, 253, -1, -0.4);
    const expected = [0, -0, 0, 0.3, -0.4, -0.4];
    assert.deepEqual(
      cos.mock.calls.map((call) => call.arguments[0]),
      expected,
    );
    assert.deepEqual(
      sin.mock.calls.map((call) => call.arguments[0]),
      expected,
    );
  } finally {
    cos.mock.restore();
    sin.mock.restore();
  }
});
