import assert from "node:assert/strict";
import { test } from "node:test";
import { thermalItems } from "@/core/survivalCouplingSystem";
import type * as Hud from "@/survival/survivalStatusHud.js";

const prior = Object.getOwnPropertyDescriptor(globalThis, "document");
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
let hud: typeof Hud;
try {
  hud = await import("@/survival/survivalStatusHud.js");
} finally {
  if (prior) Object.defineProperty(globalThis, "document", prior);
  else Reflect.deleteProperty(globalThis, "document");
}

test("HUD retains the last observed pressure snapshot across unchanged displays", (t) => {
  const nodes = new Map<
    string,
    { textContent: string; dataset: Record<string, unknown> }
  >();
  const $ = (id: string) => {
    let node = nodes.get(id);
    if (!node) {
      node = { textContent: "", dataset: {} };
      nodes.set(id, node);
    }
    return node;
  };
  const survival = {
    stock: { [thermalItems.warm]: 1 },
    cozyMode: false,
    quickbar: [],
    research: [],
    age: 0,
    hunger: 80,
    temperature: 30,
    peacefulNight: false,
    raid: { day: 3 },
    survivalCondition: {
      tier: 1,
      wetness: 10,
      temperature: 30,
      sanity: 25,
      warmCharge: 5,
      coldCharge: 0,
    },
  };
  const biome = { name: "Camp" };
  const deps = {
    $,
    basicStock: {},
    stockLabels: {},
    technologies: {},
    DAY_SECONDS: 192,
    getState: () => ({ mode: "survival", survival, player: {} }),
    worldCell: () => ({ x: 5, y: 16 }),
    ecologyBiome: () => biome,
    habitatSummary: () => "Trees",
  };
  const { survivalHud } = hud.createSurvivalStatusHud(deps, {}, () => {});
  const pressure = $("survivalCondition");
  const weakSet = WeakMap.prototype.set;
  let pressureWrites = 0;
  t.mock.method(
    WeakMap.prototype,
    "set",
    function (this: WeakMap<object, unknown>, key: object, value: unknown) {
      if (key === pressure) pressureWrites++;
      return weakSet.call(this, key, value);
    },
  );
  survivalHud();
  assert.equal(
    $("survivalVitals").textContent,
    "Wetness 10% · Temperature 30% · Sanity 25%",
  );
  assert.equal($("thermalItems").textContent, "Warm Stone 5%");
  assert.equal(pressureWrites, 1);
  pressureWrites = 0;
  for (let i = 0; i < 24; i++) {
    survival.survivalCondition.wetness = 10 + i / 100;
    survivalHud();
  }
  assert.equal(
    pressureWrites,
    process.env.EMBERWOOD_PRESSURE_BASELINE === "1" ? 24 : 0,
  );
  pressureWrites = 0;
  survival.survivalCondition.wetness = 10.5;
  survival.survivalCondition.tier = 2;
  survival.peacefulNight = true;
  survival.stock[thermalItems.warm] = 0;
  survivalHud();
  assert.equal(pressureWrites, 1);
  assert.equal(
    $("survivalVitals").textContent,
    "Wetness 11% · Temperature 30% · Sanity 25%",
  );
  assert.equal($("survivalMindLayer").dataset.sanityTier, 2);
  assert.equal($("thermalItems").textContent, "");
  assert.doesNotMatch($("survivalForecast").textContent, /Camp raid/);
});
