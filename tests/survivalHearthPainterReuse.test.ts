import assert from "node:assert/strict";
import { test } from "node:test";
import type * as Renderer from "@/survival/rendererWorldScenery.js";
const original = Object.getOwnPropertyDescriptor(globalThis, "document");
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: {
    createElement: () => ({
      toDataURL: () => "data:image/png;base64,",
      getContext: () => ({
        fillRect() {},
        putImageData() {},
        getImageData: (
          _x: number,
          _y: number,
          width: number,
          height: number,
        ) => ({
          data: new Uint8ClampedArray(width * height * 4),
        }),
      }),
    }),
  },
});
let createRendererWorldScenery: typeof Renderer.createRendererWorldScenery;
try {
  ({ createRendererWorldScenery } = await import(
    "@/survival/rendererWorldScenery.js"
  ));
} finally {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
}

test("Hearth fixtures keep paint callbacks across frames while reading the latest camp position", () => {
  const ids = ["windHearth", "kiln", "dryingRack", "stoker"];
  const captures = new Map<string, Set<() => void>>();
  const camp = { x: 5, y: 16 };
  const draws: [string, number, number, number, number][] = [];
  const ctx = { globalAlpha: 1 };
  const renderer = createRendererWorldScenery(
    {
      ctx,
      camp,
      altars: [],
      core: { x: 0, y: 0 },
      paintElementRect: () => {},
      rainArt: { updateAndDraw() {} },
      spawnView: () => ({}),
      drawRaidMarker() {},
      campProjectDone: (id: string) => ids.includes(id),
      campProjectPoint: () => ({ x: 0, y: 0 }),
      drawCampProject(id: string, paint: () => void) {
        let calls = captures.get(id);
        if (!calls) {
          calls = new Set();
          captures.set(id, calls);
        }
        calls.add(paint);
        paint();
      },
      getFishingState: () => ({
        fishing: null,
        fishingSpot: null,
        fishingSpots: [],
      }),
      drawFishingSplash() {},
    },
    {
      rect(color: string, x: number, y: number, w: number, h: number) {
        draws.push([color, x, y, w, h]);
      },
      inView: () => true,
      drawPlots() {},
      drawGroundItems() {},
    },
  );
  for (let frame = 0; frame < 24; frame++) {
    if (frame === 12) camp.x++;
    draws.length = 0;
    renderer.drawWorldScenery(
      { fuel: 1 },
      "survival",
      "play",
      frame,
      false,
      1 / 60,
      [],
      { draw() {} },
      () => {},
    );
    assert.equal(draws.length, 30);
    assert.deepEqual(draws[0], ["#51494b", camp.x * 16 + 1, 262, 5, 3]);
    assert.deepEqual(draws.at(-1), ["#b38b60", camp.x * 16 + 2, 261, 5, 2]);
  }
  assert.deepEqual([...captures.keys()], ids);
  assert.deepEqual(
    [...captures.values()].map((set) => set.size),
    new Array(4).fill(process.env.EMBERWOOD_HEARTH_PRISTINE ? 24 : 1),
  );
});
