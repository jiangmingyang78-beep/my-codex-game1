import assert from "node:assert/strict";
import test from "node:test";
import { HEIGHT, WIDTH } from "@/survival/config.js";

function stubGlobal(t, name, value) {
  Object.defineProperty(globalThis, name, { configurable: true, value });
  t.after(() => Reflect.deleteProperty(globalThis, name));
}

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
let hudModule;
try {
  hudModule = await import("@/survival/minimapAndHud.js");
} finally {
  if (originalDocument)
    Object.defineProperty(globalThis, "document", originalDocument);
  else Reflect.deleteProperty(globalThis, "document");
}
const inputModule = await import("@/survival/inputBindings.js");

test("5A HUD keeps its API, terrain-cache order, and reset state", (t) => {
  const drawCalls = [];
  const layerContext = {
    fillRect: (...args) => drawCalls.push(["fill", ...args]),
    drawImage: (_layer, ...args) => drawCalls.push(["copy", ...args]),
  };
  stubGlobal(t, "document", {
    createElement: () => ({ getContext: () => layerContext }),
  });
  const mod = hudModule;
  assert.deepEqual(Object.keys(mod), ["createMinimapAndHud"]);
  const hud = mod.createMinimapAndHud({
    camp: {},
    getState: () => ({ mode: "adventure" }),
    getWell: () => null,
    terrainTile: () => 1,
    biomeAt: () => null,
  });
  assert.deepEqual(Object.keys(hud), [
    "renderHud",
    "setMessage",
    "show",
    "resumeFromOverlay",
    "togglePause",
    "finish",
    "heldQuickItem",
    "heldTool",
    "placementOptions",
    "heldMaterial",
    "selectQuickSlot",
    "quickItemCount",
    "quickSlotMarkup",
    "paintQuickbar",
    "closeBlueprintMenu",
    "syncBlueprintMenu",
    "survivalHud",
    "encounterMarks",
    "paintLandmarkControls",
    "drawLandmarks",
    "updateMiniLayer",
    "drawMini",
    "saveLandmarkTarget",
    "invalidateMiniLayer",
    "setSelectedOre",
    "getActiveQuickSlot",
    "setActiveQuickSlot",
    "getChosenPlan",
    "setChosenPlan",
    "resetHudState",
    "clearSurvivalUiCache",
  ]);
  hud.updateMiniLayer(0, 0);
  assert.equal(drawCalls.length, WIDTH * HEIGHT);
  assert.deepEqual(drawCalls[0], ["fill", 0, 0, 3, 3]);
  drawCalls.length = 0;
  hud.updateMiniLayer(0, 0);
  assert.deepEqual(drawCalls, []);
  hud.updateMiniLayer(1, 0);
  assert.equal(drawCalls.length, 1 + HEIGHT);
  assert.deepEqual(drawCalls[0], ["copy", -3, 0]);
  assert.deepEqual(drawCalls[1], ["fill", (WIDTH - 1) * 3, 0, 3, 3]);
  drawCalls.length = 0;
  hud.invalidateMiniLayer();
  hud.updateMiniLayer(1, 0);
  assert.equal(drawCalls.length, WIDTH * HEIGHT);
  assert.deepEqual(drawCalls[0], ["fill", 0, 0, 3, 3]);
  hud.setActiveQuickSlot(4);
  hud.setChosenPlan("wall");
  assert.equal(hud.getActiveQuickSlot(), 4);
  assert.equal(hud.getChosenPlan(), "wall");
  hud.resetHudState();
  assert.equal(hud.getActiveQuickSlot(), 0);
  assert.equal(hud.getChosenPlan(), "floor");
});

test("5A input keeps its API, key edges and pointer owner", (t) => {
  const events = [];
  const targets = new Map();
  function target(id) {
    if (targets.has(id)) return targets.get(id);
    const listeners = new Map();
    const result = {
      addEventListener(type, callback, options) {
        events.push([id, type, options]);
        const handlers = listeners.get(type) ?? [];
        handlers.push(callback);
        listeners.set(type, handlers);
      },
      dispatch(type, event = {}) {
        for (const cb of listeners.get(type) ?? []) cb(event);
      },
      setAttribute() {},
      add() {},
      querySelectorAll: () => [],
    };
    targets.set(id, result);
    return result;
  }
  stubGlobal(t, "document", target("document"));
  stubGlobal(t, "window", target("window"));
  stubGlobal(t, "Option", class {});
  const state = {
    mode: "survival",
    phase: "play",
    tick: 1,
    player: {},
    survival: { landmarks: [] },
  };
  const keys = new Set();
  const effects = [];
  let pressState = null;
  const mod = inputModule;
  assert.deepEqual(Object.keys(mod), ["bindSurvivalInputs"]);
  const inputs = mod.bindSurvivalInputs({
    $: target,
    canvas: target("canvas"),
    keys,
    campReach: {
      getSurvivalCamp: () => ({ x: 6, y: 16 }),
      canReachCell: () => false,
    },
    getState: () => state,
    oreTypes: {},
    terrainContent: new Proxy({}, { get: () => ({ name: "Coal" }) }),
    getCraftJob: () => null,
    getPointerPress: () => pressState,
    setPointerPress: (next) => {
      pressState = next;
    },
    setMousePosition() {},
    setPointerSelection: (cell, action) => effects.push([cell, action]),
    setInteractionBuffered: (flag) => effects.push(flag),
    setAttackBuffer: (seconds) => effects.push(seconds),
    canvasTile: () => ({ x: 2, y: 3 }),
    worldCell: () => ({ x: 2, y: 3 }),
    saveLandmarkTarget: () => {},
    paintLandmarkControls: () => {},
    heldTool: () => "hand",
    tappedTerrainAction: () => "gather",
  });
  assert.deepEqual(Object.keys(inputs), [
    "press",
    "updateAutoAttackButton",
    "updateShakeButton",
    "enterWorld",
  ]);
  assert.deepEqual(
    events.slice(0, 3).map((row) => row.slice(0, 2)),
    [
      ["window", "keydown"],
      ["window", "keyup"],
      ["window", "blur"],
    ],
  );
  // Audio unlock and pagehide saves now belong to the shared lifecycle owner.
  assert.equal(events.some(([id, type, options]) =>
    id === "window" && (type === "pagehide" || options?.once)), false);
  inputs.press("e");
  inputs.press("e");
  inputs.press(" ");
  assert.deepEqual(effects, [true, 0.15]);
  target("window").dispatch("keyup", { key: "E" });
  assert.equal(keys.has("e"), false);
  const pointer = (pointerId) => ({
    pointerId,
    pointerType: "touch",
    button: 0,
    clientX: 10,
    clientY: 14,
  });
  target("canvas").dispatch("pointerdown", pointer(3));
  target("canvas").dispatch("pointerdown", pointer(4));
  target("window").dispatch("pointercancel", pointer(4));
  target("window").dispatch("pointerup", pointer(4));
  assert.equal(pressState.id, 3);
  target("window").dispatch("pointerup", pointer(3));
  assert.equal(pressState, null);
  assert.deepEqual(effects.slice(-2), [[{ x: 2, y: 3 }, "gather"], true]);
  target("canvas").dispatch("pointerdown", pointer(5));
  target("window").dispatch("pointercancel", pointer(5));
  assert.equal(pressState, null);
  target("landmarkKind").value = "pin";
  target("addLandmark").dispatch("click");
  assert.deepEqual(state.survival.landmarks, [{ x: 2, y: 3, kind: "pin" }]);
});
