import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
let createRendererHero;
let heroArt;
let itemArt;
try {
  ({ createRendererHero } = await import("@/survival/rendererHero.js"));
  ({ heroArt } = await import("@/survival/characterSprites.js"));
  ({ itemArt } = await import("@/survival/itemSprites.js"));
} finally {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
}

test("Survival hero keeps the same drawing commands and compositing order", () => {
  const trace = [];
  const artNames = new Map();
  for (const [armor, byFace] of Object.entries(heroArt))
    for (const [face, sprite] of Object.entries(byFace))
      artNames.set(sprite, `${armor}:${face}`);
  artNames.set(itemArt.hand.image, "hand");
  const record = (name) => (...args) => trace.push([name, ...args]);
  const paint = {
    set globalAlpha(value) {
      trace.push(["alpha", value]);
    },
    drawImage: (image, ...args) => trace.push(["image", artNames.get(image), ...args]),
    save: record("save"),
    restore: record("restore"),
  };
  let state;
  let gear;
  let tool = "hand";
  let held = null;
  const { hero } = createRendererHero(
    {
      ctx: paint,
      getState: () => state,
      heldQuickItem: () => held,
      heldTool: () => tool,
      loadout: () => gear,
      combatWeapon: () => ({ arc: 0.5, range: 12, color: "#fff" }),
    },
    {
      rect: record("rect"),
      shadow: record("shadow"),
      sprite: (sprite, ...args) => trace.push(["sprite", artNames.get(sprite), ...args]),
      heldWeapon: record("tool"),
    },
  );
  const actor = { x: 88, y: 264, dx: 0, dy: 1, hurt: 0, moving: false };
  state = {
    mode: "survival",
    survival: { stock: {} },
    player: actor,
    tick: 0,
    flash: 0,
    reducedMotion: false,
  };
  for (let i = 0; i < 24; i++) hero();
  held = { key: "hand" };
  hero();
  tool = "water";
  hero();
  gear = {
    inventory: [
      { id: "shoe", base: "runner" },
      { id: "coat", base: "leather" },
      { id: "weapon", base: "sword" },
    ],
    equipped: { boots: "shoe", armor: "coat", weapon: "weapon" },
  };
  state.player = { ...actor, dx: -1, dy: 0, moving: true, walk: 17 };
  hero();
  state.player = {
    ...actor,
    action: { kind: "attack", tool: "sword", dx: 0, dy: -1, elapsed: 0.2, duration: 1 },
  };
  state.flash = 0.15;
  hero();
  state.player = { ...actor, hurt: 0.2 };
  state.flash = 0;
  const before = trace.length;
  hero();
  assert.equal(trace.length, before);
  assert.ok(!trace.some((call) => call.includes(undefined)));
  assert.equal(
    createHash("sha256").update(JSON.stringify(trace)).digest("hex"),
    "53514a70a2ddf1f6e6b25455b4b781832098bceab9d23e27e23f62faf190cf7a",
  );
});
