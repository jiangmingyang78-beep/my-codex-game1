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
let createRendererFrameActors;
let createRendererSurvivalActors;
try {
  ({ createRendererFrameActors } = await import(
    "@/survival/rendererFrameActors.js"
  ));
  ({ createRendererSurvivalActors } = await import(
    "@/survival/rendererSurvivalActors.js"
  ));
} finally {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
}

test("Reused actors keep stable ties, live squash values, and mode-local burn drawing", () => {
  const trace = [];
  const { drawFrameActors } = createRendererFrameActors(
    {
      survivalViews: { drawPickups: () => trace.push("pickups") },
      drawParticles: () => trace.push("particles"),
      drawArrows: () => trace.push("arrows"),
      addGearActors: () => {},
    },
    {
      addSurvivalActors: (actors) =>
        actors.push({ y: 16, draw: () => trace.push("scenery") }),
      squashed: (_x, y, sx, sy, draw) => {
        trace.push([y, sx, sy]);
        draw();
      },
      drawEnemy: () => trace.push("enemy"),
      hero: () => trace.push("hero"),
      rect: () => trace.push("burn"),
      drawEnemyThreats: () => trace.push("threats"),
    },
  );
  const enemy = { x: 7, y: 16, hp: 3, thermal: { burnUntil: 4 } };
  drawFrameActors([], [enemy], "survival", { age: 5 }, { x: 5, y: 16 }, 0);
  assert.deepEqual(trace, [
    [20, 1, 1],
    "enemy",
    "scenery",
    [19, 1, 1],
    "hero",
    "pickups",
    "arrows",
    "threats",
    "particles",
  ]);
  trace.length = 0;
  drawFrameActors([], [enemy], "survival", { age: 1 }, { x: 5, y: 16 }, 0);
  assert.ok(trace.includes("burn"));
  trace.length = 0;
  enemy.y = 24;
  enemy.hurtTimer = 1;
  drawFrameActors([], [enemy], "adventure", null, { x: 5, y: 16, sqx: 0.8 }, 0);
  assert.deepEqual(trace, [
    [19, 0.8, 1],
    "hero",
    [28, 1.1, 0.9],
    "enemy",
    "arrows",
    "threats",
    "particles",
  ]);
  trace.length = 0;
  const originalSort = Array.prototype.sort;
  let sortCalls = 0;
  Array.prototype.sort = function (...args) {
    sortCalls++;
    return originalSort.apply(this, args);
  };
  try {
    for (let frame = 0; frame < 24; frame++)
      drawFrameActors([], [], "adventure", null, { x: 5, y: 18 }, 0);
  } finally {
    Array.prototype.sort = originalSort;
  }
  assert.equal(sortCalls, 0);
  assert.deepEqual(
    trace,
    Array.from({ length: 24 }, () => [
      [21, 1, 1],
      "hero",
      "arrows",
      "threats",
      "particles",
    ]).flat(),
  );
});

test("Cultivated actor reuse preserves depth and reads live growth", () => {
  const plant = { tx: 1, ty: 2, stage: 0 };
  const drawn = [];
  const { addSurvivalActors } = createRendererSurvivalActors(
    {
      camp: { x: 0, y: 0 },
      getWell: () => ({ x: 0, y: 0 }),
      getState: () => ({ survival: { animals: [] }, plantRegistry: [plant] }),
      getWildlife: () => [],
      nightGuests: () => [],
      getCritterWork: () => ({}),
      getCampCritters: () => [],
      getCritterGiftBubble: () => null,
    },
    {
      inView: () => true,
      drawCultivatedPlant: (tree, x, y) => drawn.push([tree.stage, x, y]),
      visibleSurvivalCells: () => ({ builds: [] }),
    },
  );
  const actors = [];
  addSurvivalActors(actors);
  const [first] = actors;
  assert.equal(first.y, 40);
  first.draw();
  actors.length = 0;
  plant.stage = 2;
  addSurvivalActors(actors);
  assert.equal(actors[0], first);
  first.draw();
  assert.deepEqual(drawn, [
    [0, 24, 40],
    [2, 24, 40],
  ]);
});

test("Animals and night visitors reuse entries with current depth and animation", () => {
  const camp = { x: 0, y: 0 };
  const animal = { x: 20, y: 12 };
  const wild = { x: 30, y: 14 };
  const guest = { x: 40, y: 16, id: 0, kind: "snow_guest" };
  let survival = { age: 0, animals: [animal] };
  const drawn = [];
  const { addSurvivalActors } = createRendererSurvivalActors(
    {
      camp,
      getWell: () => camp,
      getState: () => ({ survival, plantRegistry: [] }),
      getWildlife: () => [wild],
      nightGuests: () => [guest],
      getCritterWork: () => ({}),
      getCampCritters: () => [],
      getCritterGiftBubble: () => null,
    },
    {
      inView: (x) => x >= 0,
      drawAnimal: ({ y }) => drawn.push(y),
      drawWildAnimal: ({ y }) => drawn.push(y),
      rect: (color, x, y) => drawn.push([color, x, y]),
      visibleSurvivalCells: () => ({ builds: [] }),
    },
  );
  const first = [];
  addSurvivalActors(first);
  const [, farmActor, wildActor, guestActor] = first;
  assert.deepEqual([farmActor.y, wildActor.y, guestActor.y], [12, 14, 16]);
  guestActor.draw();
  assert.deepEqual(drawn[1], ["#edf9fa", 41, 10]);
  drawn.length = 0;
  [camp.x, animal.y, wild.y, guest.y] = [8, 22, 24, 26];
  survival = { age: Math.PI / 4.8, animals: [animal] };
  const next = [];
  addSurvivalActors(next);
  for (const [index, reused] of [farmActor, wildActor, guestActor].entries()) {
    assert.equal(next[index + 1], reused);
    reused.draw();
  }
  assert.deepEqual(
    next.slice(1).map(({ y }) => y),
    [22, 24, 26],
  );
  assert.deepEqual(drawn.slice(0, 4), [
    22,
    24,
    ["#435569", 35, 29],
    ["#edf9fa", 39, 19],
  ]);
  wild.x = -1;
  survival.animals = [];
  const visible = [];
  addSurvivalActors(visible);
  assert.deepEqual(visible.slice(1), [guestActor]);
});
