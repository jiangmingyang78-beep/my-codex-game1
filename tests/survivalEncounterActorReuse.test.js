import assert from "node:assert/strict";
import { test } from "node:test";
import { encounterById } from "@/systems/survival/encounterPlan.ts";

const saved = Object.getOwnPropertyDescriptor(globalThis, "document");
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
  if (saved) Object.defineProperty(globalThis, "document", saved);
  else Reflect.deleteProperty(globalThis, "document");
}

test("Encounter actors keep ordering, culling and live spent state while reusing the draw entries", () => {
  const prop = { kind: "buried_waymarker", x: -1, y: 4, interactive: true };
  const offscreen = { kind: "lantern", x: 16, y: 4, interactive: false };
  const site = {
    id: "waystation",
    templateId: "buried_waystation",
    props: [offscreen, prop],
  };
  const survivors = { animals: [], encounterProgress: { spent: [] } };
  let player = { x: -8, y: 72 };
  let visible = true;
  const commands = [];
  const ctx = {
    fillRect(...args) {
      commands.push([this.fillStyle, ...args]);
    },
    fillText(...args) {
      commands.push(["text", ...args]);
    },
    save() {
      commands.push("save");
    },
    restore() {
      commands.push("restore");
    },
  };
  const { addSurvivalActors } = createRendererSurvivalActors(
    {
      ctx,
      camp: { x: 0, y: 0 },
      getWell: () => ({ x: 0, y: 0 }),
      getState: () => ({
        survival: survivors,
        seededWorld: { encounters: [site] },
        plantRegistry: [],
        player,
      }),
      getWildlife: () => [],
      nightGuests: () => [],
      getCritterWork: () => ({}),
      getCampCritters: () => [],
      getCritterGiftBubble: () => null,
    },
    {
      inView: (x) => visible && x < 24,
      visibleSurvivalCells: () => ({ builds: [] }),
    },
  );
  function frame() {
    commands.length = 0;
    const actors = [];
    addSurvivalActors(actors);
    if (visible) {
      assert.equal(actors.length, 2); // visible prop first; well second
      assert.equal(actors[0].y, prop.y * 16 + 8);
      actors[0].draw();
    }
    return { actor: actors[0], ink: [...commands] };
  }
  const first = frame();
  assert.deepEqual(first.ink.slice(-3), [
    "save",
    ["text", "E", -8, 58],
    "restore",
  ]);
  const base = encounterById.get(site.templateId).color;
  assert(first.ink.some((op) => op[0] === base));
  const actorIds = new Set([first.actor]);
  for (let i = 1; i < 24; i++) {
    const same = frame();
    actorIds.add(same.actor);
    assert.deepEqual(same.ink, first.ink);
  }
  player = { x: 24, y: 72 };
  assert.deepEqual(frame().ink, first.ink.slice(0, -3));
  survivors.encounterProgress.spent = [site.id];
  player = { x: -8, y: 72 };
  const used = frame();
  assert(used.ink.some((op) => op[0] === "#686265"));
  assert(!used.ink.some((op) => op[0] === "text"));
  visible = false;
  assert.deepEqual(frame().ink, []);
  visible = true;
  prop.y = 5;
  survivors.encounterProgress.spent = [];
  const moved = frame();
  assert.deepEqual(moved.ink.slice(-3), [
    "save",
    ["text", "E", -8, 74],
    "restore",
  ]);
  actorIds.add(moved.actor);
  assert.equal(actorIds.size, 1);
});
