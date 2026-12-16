import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

const originalDocument = Object.getOwnPropertyDescriptor(
  globalThis,
  "document",
);
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: {
    createElement: () => ({
      toDataURL: () => "data:image/png;base64,",
      getContext: () => ({
        fillRect() {},
        putImageData() {},
        getImageData: (_x, _y, w, h) => ({
          data: new Uint8ClampedArray(w * h * 4),
        }),
      }),
    }),
  },
});
let createRendererWorldScenery;
try {
  ({ createRendererWorldScenery } = await import(
    "@/survival/rendererWorldScenery.js"
  ));
} finally {
  if (originalDocument)
    Object.defineProperty(globalThis, "document", originalDocument);
  else Reflect.deleteProperty(globalThis, "document");
}

test("Rest Corner, Stake Trap and Coop Feeder reuse their painters as the camp moves", () => {
  const active = new Set(["restCorner", "stakes", "feedingTrough"]);
  const commands = [];
  const callbacks = new Set();
  const camp = { x: 6, y: 16 };
  let visible = true;
  const record =
    (type) =>
    (...args) =>
      commands.push([type, ...args]);
  const { drawWorldScenery } = createRendererWorldScenery(
    {
      ctx: {
        set globalAlpha(a) {
          commands.push(["alpha", a]);
        },
      },
      camp,
      drawRaidMarker: record("raid"),
      getFishingState: () => ({ fishingSpots: [] }),
      drawFishingSplash: (_ctx, time, reduced) =>
        commands.push(["fishing", time, reduced]),
      rainArt: { updateAndDraw: (_ctx, dt) => commands.push(["rain", dt]) },
      campProjectDone: (id) => active.has(id),
      drawCampProject: (id, paint) => {
        callbacks.add(paint);
        commands.push(["project", id]);
        paint();
      },
      spawnView: () => null,
    },
    {
      rect: record("rect"),
      inView: () => visible,
      drawPlots: record("plots"),
      drawGroundItems: record("items"),
    },
  );
  const marks = { draw: () => {} };
  const flame = record("flame");
  const draw = (i) =>
    drawWorldScenery(
      { fuel: i % 3 ? 20 : 0 },
      "survival",
      i % 4 ? "play" : "pause",
      i / 48,
      i % 2 === 0,
      1 / 60,
      [],
      marks,
      flame,
    );
  for (let i = 0; i < 24; i++) {
    camp.x = 6 + (i % 5);
    camp.y = 16 - (i % 2);
    draw(i);
  }
  assert.equal(
    callbacks.size,
    process.env.EMBERWOOD_CAMP_PAINTERS_BASELINE ? 72 : 3,
  );
  visible = false;
  const before = commands.filter(([kind]) => kind === "project").length;
  draw(25);
  assert.equal(commands.filter(([kind]) => kind === "project").length, before);
  const digest = createHash("sha256")
    .update(JSON.stringify(commands))
    .digest("hex");
  if (process.env.EMBERWOOD_CAMP_PAINTERS_BASELINE)
    console.log({ digest, count: commands.length });
  else
    assert.equal(
      digest,
      "89034255d3b882af63afc495776dfb210909eba536476a54d36f88ce02380b4e",
    );
});
