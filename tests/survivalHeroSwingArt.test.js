import assert from "node:assert/strict";
import { test } from "node:test";

const prior = Object.getOwnPropertyDescriptor(globalThis, "document");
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
try {
  ({ createRendererHero } = await import("@/survival/rendererHero.js"));
} finally {
  if (prior) Object.defineProperty(globalThis, "document", prior);
  else Reflect.deleteProperty(globalThis, "document");
}

test("the hero reads weapon metadata only for visible attack arcs", () => {
  const state = {
    mode: "survival",
    survival: { stock: {} },
    player: { x: 92, y: 236, dx: 1, dy: 0, walk: 0 },
    flash: 0,
    tick: 1,
  };
  let reads = 0;
  const swing = [];
  const ctx = {
    globalAlpha: 1,
    save() {},
    restore() {
      this.globalAlpha = 1;
    },
  };
  const { hero } = createRendererHero(
    {
      ctx,
      getState: () => state,
      loadout: () => null,
      heldTool: () => null,
      heldQuickItem: () => null,
      combatWeapon: () => {
        reads++;
        return { arc: 0.12, range: 30, color: "#ffe1a7" };
      },
    },
    {
      rect: (...args) => {
        if (ctx.globalAlpha < 1) swing.push(args);
      },
      heldWeapon() {},
      shadow() {},
      sprite() {},
    },
  );
  for (let frame = 0; frame < 24; frame++) hero();
  state.player.moving = true;
  for (let frame = 0; frame < 24; frame++) hero();
  for (const [kind, elapsed] of [
    ["chop", 0.3],
    ["attack", 0.7],
  ]) {
    state.player.action = { kind, dx: 1, dy: 0, elapsed, duration: 1 };
    hero();
  }
  assert.equal(reads, 0);
  assert.deepEqual(swing, []);
  state.player.action.elapsed = 0.35;
  hero();
  assert.equal(reads, 1);
  assert.equal(swing.length, 11);
  assert.deepEqual(swing[0], [
    "#ffe1a7",
    92 +
      Math.cos(-0.5 * 1.92 + (0.35 - 0.12) * 0.7) * (30 * (0.48 + 0.35 * 0.32)),
    231 +
      Math.sin(-0.5 * 1.92 + (0.35 - 0.12) * 0.7) * (30 * (0.48 + 0.35 * 0.32)),
    2,
    1,
  ]);
});
