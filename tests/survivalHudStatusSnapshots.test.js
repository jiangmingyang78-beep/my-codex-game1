import assert from "node:assert/strict";
import test from "node:test";

const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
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
const { createSurvivalStatusHud } = await import(
  "@/survival/survivalStatusHud.js"
).finally(() => {
  if (previous) Object.defineProperty(globalThis, "document", previous);
  else Reflect.deleteProperty(globalThis, "document");
});

test("Survival status snapshots change only with shortcut or research contents", () => {
  const nodes = new Map();
  const copies = { quickbar: 0, research: 0 };
  const tracked = (items, type) => {
    Object.defineProperty(items, "slice", {
      value() {
        copies[type]++;
        return Array.prototype.slice.call(items);
      },
    });
    return items;
  };
  const survival = {
    age: 0,
    hunger: 100,
    temperature: 70,
    stock: {},
    quickbar: tracked(["wood", null], "quickbar"),
    research: tracked(["woodworking"], "research"),
  };
  const biome = { name: "Pines" };
  const ui = { activeQuickSlot: 0 };
  let paints = 0;
  const hud = createSurvivalStatusHud(
    {
      $(id) {
        if (!nodes.has(id)) nodes.set(id, {});
        return nodes.get(id);
      },
      basicStock: {},
      stockLabels: {},
      technologies: { woodworking: {}, herbalism: {} },
      DAY_SECONDS: 60,
      getState: () => ({ mode: "survival", survival, player: {} }),
      worldCell: () => ({ x: 0, y: 0 }),
      ecologyBiome: () => biome,
      habitatSummary: () => "forest",
    },
    ui,
    () => paints++,
  );
  hud.survivalHud();
  for (let i = 1; i <= 24; i++) {
    ui.activeQuickSlot = i % 2;
    survival.hunger = 100 - i;
    hud.survivalHud();
  }
  assert.deepEqual(copies, { quickbar: 1, research: 1 });
  assert.equal(paints, 25);
  assert.equal(nodes.get("hungerValue").textContent, "76%");
  survival.quickbar[0] = "stone";
  hud.survivalHud();
  assert.deepEqual(copies, { quickbar: 2, research: 1 });
  survival.research.push("herbalism");
  hud.survivalHud();
  assert.deepEqual(copies, { quickbar: 2, research: 2 });
  assert.match(nodes.get("openTech").innerHTML, /2 \/ 2/);
  hud.survivalHud();
  assert.equal(paints, 27);
  hud.clearSurvivalUiCache();
  hud.survivalHud();
  assert.deepEqual(copies, { quickbar: 3, research: 3 });
  assert.equal(paints, 28);
});
