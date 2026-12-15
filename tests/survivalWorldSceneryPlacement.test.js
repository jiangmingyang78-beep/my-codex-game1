import assert from "node:assert/strict";
import { test } from "node:test";
const beforeDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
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
  if (beforeDocument)
    Object.defineProperty(globalThis, "document", beforeDocument);
  else Reflect.deleteProperty(globalThis, "document");
}

test("World scenery projects the current camp and beacon across moves and culls", () => {
  const ctx = {};
  const camp = { x: 5, y: 16 };
  const fired = [];
  const painted = [];
  let visible = true;
  const make = createRendererWorldScenery(
    {
      ctx,
      camp,
      getFishingState: () => ({ fishingSpots: [] }),
      drawFishingSplash() {},
      spawnView() {},
      drawRaidMarker() {},
      rainArt: { updateAndDraw() {} },
      campProjectDone: (id) => id === "watchPyre",
      drawCampProject: (_id, paint) => paint(),
    },
    {
      inView: () => visible,
      rect: (...args) => painted.push(args),
      drawPlots() {},
      drawGroundItems() {},
    },
  );
  const draw = (fuel) =>
    make.drawWorldScenery(
      { fuel },
      "survival",
      "play",
      0,
      false,
      0,
      [],
      { draw() {} },
      (...args) => fired.push(args),
    );
  draw(30);
  assert.deepEqual(fired.splice(0), [
    [88, 264, "#f49a59"],
    [184, 255, "#f4bb73", 0.7],
  ]);
  assert.deepEqual(painted.splice(0), [["#80684e", 182, 255, 4, 11]]);
  camp.x = -2;
  camp.y = 4;
  draw(0);
  assert.deepEqual(fired, []);
  assert.deepEqual(painted.splice(0), [
    ["#605658", -29, 72, 10, 3],
    ["#80684e", 70, 63, 4, 11],
  ]);
  visible = false;
  draw(30);
  assert.deepEqual(fired, []);
  assert.deepEqual(painted, []);
});

test("Beacon and berry feeder reuse painters across fueled and relocated frames", () => {
  const camp = { x: 5, y: 16 };
  const painters = new Map();
  const marks = [];
  const make = createRendererWorldScenery(
    {
      ctx: {},
      camp,
      getFishingState: () => ({ fishingSpots: [] }),
      drawFishingSplash() {},
      spawnView() {},
      drawRaidMarker() {},
      rainArt: { updateAndDraw() {} },
      campProjectDone: (id) => id === "watchPyre" || id === "berryFeeder",
      campProjectPoint: () => ({ x: camp.x * 16 + 24, y: camp.y * 16 + 21 }),
      drawCampProject(id, paint) {
        if (painters.has(id)) assert.equal(paint, painters.get(id));
        painters.set(id, paint);
        paint();
      },
    },
    {
      inView: () => true,
      rect: (...args) => marks.push(args),
      drawPlots() {},
      drawGroundItems() {},
    },
  );
  const draw = (fuel) =>
    make.drawWorldScenery(
      { fuel },
      "survival",
      "play",
      0,
      false,
      0,
      [],
      { draw() {} },
      (...args) => marks.push(args),
    );
  for (let frame = 0; frame < 24; frame++) {
    camp.x = 5 + frame * 2;
    camp.y = 16 - frame;
    const fuel = frame % 2;
    const x = camp.x * 16 + 8;
    const y = camp.y * 16 + 8;
    const fire = fuel ? [x, y, "#f49a59"] : ["#605658", x - 5, y, 10, 3];
    draw(fuel);
    assert.deepEqual(marks.splice(0), [
      fire,
      ["#80684e", x + 94, y - 9, 4, 11],
      ...(fuel ? [[x + 96, y - 9, "#f4bb73", 0.7]] : []),
      ["#423034", x + 9, y + 14, 14, 4],
      ["#855e4c", x + 10, y + 10, 12, 6],
      ["#d6a67b", x + 10, y + 10, 12, 1],
      ["#734739", x + 12, y + 11, 8, 3],
      ["#e5879e", x + 13, y + 11, 2, 2],
      ["#d36987", x + 16, y + 12, 2, 2],
      ["#efadad", x + 19, y + 11, 1, 2],
      ["#a5785c", x + 11, y + 15, 10, 1],
    ]);
  }
  assert.deepEqual([...painters.keys()], ["watchPyre", "berryFeeder"]);
});
