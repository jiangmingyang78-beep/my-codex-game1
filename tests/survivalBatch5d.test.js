import assert from "node:assert/strict";
import test from "node:test";
import { SIZE } from "@/survival/config.js";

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
let rendererModule;
try {
  rendererModule = await import("@/survival/renderer.js");
} finally {
  if (original) Object.defineProperty(globalThis, "document", original);
  else Reflect.deleteProperty(globalThis, "document");
}

test("5D renderer locks its API, ordered canvas operations, animation action and cell cache", () => {
  const calls = [];
  const ctx = new Proxy(
    {},
    {
      get:
        (_target, field) =>
        (...args) =>
          calls.push([field, ...args]),
    },
  );
  const state = {
    camera: { x: 0, y: 0 },
    survival: { builds: {}, plots: {}, groundItems: {} },
    player: { x: 12, y: 10, dx: -1, dy: 0 },
  };
  assert.deepEqual(Object.keys(rendererModule), ["createSurvivalRenderer"]);
  const renderer = rendererModule.createSurvivalRenderer({
    ctx,
    altars: [],
    getState: () => state,
    contentId: (group, tool) => group + ":" + tool,
  });
  assert.deepEqual(Object.keys(renderer), [
    "rect",
    "sprite",
    "tiles",
    "shadow",
    "altarDraw",
    "gateDraw",
    "startAction",
    "actionAt",
    "heldWeapon",
    "hero",
    "drawSeedTelegraph",
    "drawEnemyThreats",
    "drawEnemy",
    "drawImpactRings",
    "landRain",
    "squashed",
    "drawBuildBounce",
    "inView",
    "visibleSurvivalCells",
    "clearVisibleCells",
    "bounceArc",
    "drawGroundItems",
    "drawStructure",
    "drawAnimal",
    "drawWildAnimal",
    "drawCultivatedPlant",
    "addSurvivalActors",
    "drawFencePreview",
    "drawTileCursor",
    "draw",
    "resetCamera",
  ]);
  const img = {};
  renderer.sprite({ image: img, anchorX: 1, anchorY: 2 }, 10.6, 20.4, true);
  assert.deepEqual(calls, [
    ["save"],
    ["translate", 23, 0],
    ["scale", -1, 1],
    ["drawImage", img, 10, 18],
    ["restore"],
  ]);
  calls.length = 0;
  renderer.squashed(2, 3, 1, 1, () => calls.push(["paint"]));
  renderer.squashed(2, 3, 1.2, 0.8, () => calls.push(["paint"]));
  assert.deepEqual(calls, [
    ["paint"],
    ["save"],
    ["translate", 2, 3],
    ["scale", 1.2, 0.8],
    ["translate", -2, -3],
    ["paint"],
    ["restore"],
  ]);
  renderer.actionAt("chop", { x: 12, y: 10 }, "copperPick");
  assert.deepEqual(state.player.action, {
    kind: "chop",
    duration: 0.29,
    elapsed: 0,
    dx: -1,
    dy: 0,
    tool: "copperPick",
    contentId: "stock:copperPick",
  });
  const first = renderer.visibleSurvivalCells();
  assert.equal(renderer.visibleSurvivalCells(), first);
  state.camera.x += SIZE;
  const second = renderer.visibleSurvivalCells();
  assert.notEqual(first, second);
  renderer.clearVisibleCells();
  assert.notEqual(second, renderer.visibleSurvivalCells());
  assert.deepEqual(renderer.bounceArc(0, 50), { z: 0, since: -1 });
});

test("survival camera follows once before painting and resets without changing the viewport object", () => {
  const camera = { x: 0, y: 0 };
  const player = { x: 192, y: 112 };
  const state = {
    mode: "survival",
    camera,
    player,
    tick: 0,
    frameDt: 0.02,
    shakeEnabled: true,
    reducedMotion: false,
    trauma: 1,
    impulseX: -3,
    impulseY: 2,
  };
  const painted = new Error("first world transform");
  const calls = [];
  const renderer = rendererModule.createSurvivalRenderer({
    ctx: {
      fillRect() {},
      save() {},
      translate(x, y) {
        calls.push([x, y]);
        throw painted;
      },
    },
    altars: [],
    getState: () => state,
    getTerrainHelpers: () => ({}),
    unloadDistantChunks: () => calls.push([camera.x, camera.y]),
  });
  function draw(x, y) {
    const before = [camera.x, camera.y];
    assert.throws(renderer.draw, (error) => error === painted);
    assert.equal(state.camera, camera);
    assert.deepEqual(camera, { x, y });
    assert.deepEqual(calls.splice(0), [before, [-x, -y]]);
  }
  draw(-3, 7);
  state.shakeEnabled = false;
  player.x += 110;
  draw(20, 0);
  state.shakeEnabled = true;
  state.reducedMotion = true;
  player.y += 111;
  draw(110, 111);
  player.x += 50;
  renderer.resetCamera();
  draw(160, 111);
  player.x = -1e6;
  player.y = 1e6;
  draw(-32768, 32768 - 224);
  state.mode = "adventure";
  draw(0, 288);
  state.reducedMotion = false;
  state.tick = 0.1;
  draw(-4, 288);
});
