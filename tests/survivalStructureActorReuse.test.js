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
let createRendererSurvivalActors;
try {
  ({ createRendererSurvivalActors } = await import(
    "@/survival/rendererSurvivalActors.js"
  ));
} finally {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
}

test("Static builds reuse their callbacks while floors still draw first", () => {
  const floor = ["804", "floor"];
  const wall = ["805", "wall"];
  let builds = [floor, wall];
  let phase = 0;
  const events = [];
  const callbacks = new Set();
  const { addSurvivalActors } = createRendererSurvivalActors(
    {
      camp: { x: 0, y: 0 },
      getWell: () => ({ x: 0, y: 0 }),
      getState: () => ({ survival: { animals: [] }, plantRegistry: [] }),
      getWildlife: () => [],
      nightGuests: () => [],
      getCritterWork: () => ({}),
      getCampCritters: () => [],
      getCritterGiftBubble: () => null,
    },
    {
      inView: () => phase !== -1,
      visibleSurvivalCells: () => ({ builds }),
      drawBuildBounce: (id, at, draw) => {
        events.push(["bounce", id, at.x, at.y, phase]);
        callbacks.add(draw);
        draw();
      },
      drawStructure: (kind, id) => events.push([kind, id]),
    },
  );
  const entries = new Set();
  for (let i = 0; i < 24; i++) {
    phase = i;
    const actors = [];
    events.length = 0;
    addSurvivalActors(actors);
    assert.deepEqual(events, [
      ["bounce", "804", 72, 264, phase],
      ["floor", "804"],
    ]);
    const [, entry] = actors;
    entries.add(entry);
    entry.draw();
    assert.deepEqual(events.slice(2), [
      ["bounce", "805", 88, 264, phase],
      ["wall", "805"],
    ]);
  }
  assert.equal(entries.size, 1);
  assert.equal(callbacks.size, 2);
  phase = -1;
  events.length = 0;
  const culled = [];
  addSurvivalActors(culled);
  assert.equal(culled.length, 1);
  assert.deepEqual(events, []);
  phase = 25;
  builds = [["805", "fence"]];
  const rebuilt = [];
  addSurvivalActors(rebuilt);
  assert(!entries.has(rebuilt[1]));
  rebuilt[1].draw();
  assert.deepEqual(events, [
    ["bounce", "805", 88, 264, 25],
    ["fence", "805"],
  ]);
});
