import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

const documentBefore = Object.getOwnPropertyDescriptor(globalThis, "document");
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
let createRendererGroundItems;
let itemArt;
try {
  ({ createRendererGroundItems } = await import(
    "@/survival/rendererGroundItems.js"
  ));
  ({ itemArt } = await import("@/survival/itemSprites.js"));
} finally {
  if (documentBefore)
    Object.defineProperty(globalThis, "document", documentBefore);
  else Reflect.deleteProperty(globalThis, "document");
}

test("ground piles share row geometry by kind count across frames", ({
  mock,
}) => {
  const commands = [];
  const drops = [
    { wood: 1, seed: 2, berry: 1, stone: 2 },
    { stone: 2, wood: 3, seed: 2, berry: 1 },
  ];
  const piles = [
    ["804", { items: drops[0] }],
    ["805", { items: drops[1] }],
    ["806", { items: { ...drops[0] } }],
  ];
  const images = new Map(
    Object.keys(drops[0]).map((id) => [itemArt[id].image, id]),
  );
  const motion = new WeakMap([[piles[0][1], { x: 110, y: 255, age: 0 }]]);
  const state = { survival: { age: 0 }, tick: 10 };
  const { drawGroundItems } = createRendererGroundItems(
    {
      ctx: {
        set globalAlpha(value) {
          commands.push(["alpha", value]);
        },
        drawImage: (art, ...args) =>
          commands.push(["draw", images.get(art), ...args]),
      },
      getState: () => state,
      getDropMotion: () => motion,
    },
    {
      visibleSurvivalCells: () => ({ piles }),
      inView: () => true,
      rect: (...args) => commands.push(["rect", ...args]),
      sprite: (art, ...args) =>
        commands.push(["sprite", images.get(art.image), ...args]),
    },
  );
  const floor = mock.method(Math, "floor");
  try {
    for (let i = 0; i < 24; i++) {
      state.survival.age = i / 40;
      state.tick = 10 + i / 24;
      drawGroundItems();
    }
    const rows = floor.mock.calls.filter(({ arguments: [x] }) =>
      [0, 1 / 3, 2 / 3, 1].includes(x),
    ).length;
    assert.equal(rows, process.env.EMBERWOOD_PILE_LAYOUT_BASELINE ? 288 : 4);
  } finally {
    floor.mock.restore();
  }
  const digest = createHash("sha256")
    .update(JSON.stringify(commands))
    .digest("hex");
  if (process.env.EMBERWOOD_PILE_LAYOUT_BASELINE) console.log({ digest });
  else
    assert.equal(
      digest,
      "17eca62838d381fc48414ecf3da7b8afc1d93ad5ff47ad264e72da9a126bf634",
    );
  assert.equal(commands.length, 504);
});
