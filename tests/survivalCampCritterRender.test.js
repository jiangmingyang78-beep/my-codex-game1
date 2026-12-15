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
let createRendererSurvivalActors;
try {
  ({ createRendererSurvivalActors } = await import(
    "@/survival/rendererSurvivalActors.js"
  ));
} finally {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
}

test("camp helper actors and paint offsets stay reusable across motion and worker changes", () => {
  const fox = { x: 96, y: 215, kind: "fox", hop: 0.12, vx: 1 };
  const squirrel = { x: 102, y: 219, kind: "squirrel", hop: 0.17, vx: -1 };
  const animals = [fox, squirrel];
  const survival = { age: 0, animals: [] };
  let reducedMotion = false;
  let work = {};
  const trace = [];
  const identities = new Set();
  const offsets = new Set();
  const actorList = [];
  const { addSurvivalActors } = createRendererSurvivalActors(
    {
      camp: { x: 5, y: 16 },
      getWell: () => ({ x: 1, y: 2 }),
      getState: () => ({ survival, plantRegistry: [], reducedMotion }),
      nightGuests: () => [],
      getWildlife: () => [],
      // The simulation emits fresh actor snapshots each tick.
      getCampCritters: () => animals.map((animal) => ({ ...animal })),
      getCritterWork: () => work,
      getCritterGiftBubble: () => null,
      castShadow: (...args) => trace.push(["shadow", ...args]),
      survivalViews: {
        drawCritterWork: (_ctx, worker, age, at, left, carried) => {
          offsets.add(at);
          trace.push(["work", worker, age, at.x, at.y, left, Boolean(carried)]);
        },
      },
    },
    {
      inView: (x) => x >= 0,
      sprite: (_art, ...args) => trace.push(["sprite", ...args]),
      visibleSurvivalCells: () => ({ builds: [] }),
    },
  );
  for (let i = 0; i < 24; i++) {
    if (i === 12) animals.reverse();
    survival.age = 0.17 + i / 6;
    fox.x += 0.5;
    squirrel.y += 0.125;
    if (i === 17) reducedMotion = true;
    work = {
      chore: {
        worker: i % 2,
        carrying: i > 6,
        plan: { kind: "fuel", item: "wood" },
      },
    };
    actorList.length = 0;
    addSurvivalActors(actorList);
    for (const actor of actorList.slice(1)) {
      identities.add(actor);
      trace.push(["depth", actor.y]);
      actor.draw();
    }
  }
  const hash = createHash("sha256").update(JSON.stringify(trace)).digest("hex");
  assert.equal(
    hash,
    "0449c0b68619c2b76deacb92d2893233e273d32df396ec1ad50565538ed80721",
  );
  assert.equal(trace.length, 192);
  assert.equal(identities.size, 2);
  assert.equal(offsets.size, 2);
  assert.equal(
    trace.filter((row) => row[0] === "work" && row.at(-1)).length,
    17,
  );
});
