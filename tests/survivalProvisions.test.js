import assert from "node:assert/strict";
import test from "node:test";
import { MAX_HP } from "@/survival/config.js";

const auditDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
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
let createFarmCareAndFood;
try {
  ({ createFarmCareAndFood } = await import("@/survival/farmCareAndFood.js"));
} finally {
  if (auditDocument)
    Object.defineProperty(globalThis, "document", auditDocument);
  else Reflect.deleteProperty(globalThis, "document");
}

function provisionFixture({ cozyMode = false, phase = "play" } = {}) {
  const state = {
    mode: "survival",
    phase,
    player: { hp: MAX_HP, x: 0, y: 0 },
    survival: {
      cozyMode,
      hunger: 100,
      temperature: 100,
      shivering: false,
      warmRestSec: 0,
      age: 100,
      warmUntil: 200,
      stock: { pineTea: 2, roastIcefish: 2, bandage: 2, tonic: 2 },
    },
  };
  const calls = { saves: 0, sparks: 0, paints: 0, notices: [] };
  const elements = new Map();
  const element = (id) => {
    if (!elements.has(id)) {
      elements.set(id, {
        textContent: "",
        querySelector: () => null,
        focus() {},
      });
    }
    return elements.get(id);
  };
  const api = createFarmCareAndFood(
    {
      $: element,
      getState: () => state,
      getCraftJob: () => null,
      provisions: {
        pineTea: { hunger: 10, warmth: 55 },
        roastIcefish: { hunger: 32, warmth: 20 },
        bandage: { health: 2 },
        tonic: { health: 4, hunger: 18 },
      },
      stockLabels: {
        pineTea: "Pine Tea",
        roastIcefish: "Roast Icefish",
        bandage: "Bandage",
        tonic: "Tonic",
      },
      renderHud() {},
      survivalHud() {},
      paintPack: () => calls.paints++,
      writeSave: () => calls.saves++,
      sparks: () => calls.sparks++,
    },
    { say: (message) => calls.notices.push(message) },
  );
  return { state, calls, element, api };
}

for (const cozyMode of [false, true]) {
  const modeName = cozyMode ? "Cozy" : "Standard";

  test(`${modeName} food preserves longer cold resistance and reports its remaining duration`, () => {
    const { state, calls, api } = provisionFixture({ cozyMode });
    state.survival.hunger = 50;
    state.survival.warmUntil = 155;

    api.consumeProvision("roastIcefish");

    assert.equal(state.survival.warmUntil, 155);
    assert.equal(state.survival.hunger, 82);
    assert.equal(state.survival.stock.roastIcefish, 1);
    assert.equal(calls.saves, 1);
    assert.equal(calls.sparks, 1);
    assert.match(calls.notices.at(-1), /55\s*s\b/i);
  });

  for (const phase of ["play", "pack"]) {
    test(`${modeName} ${phase} refuses hot food without a benefit and explains why`, () => {
      const { state, calls, element, api } = provisionFixture({ cozyMode, phase });
      const before = structuredClone(state.survival);

      api.consumeProvision("pineTea");

      assert.deepEqual(state.survival, before);
      assert.equal(calls.saves, 0);
      assert.equal(calls.sparks, 0);
      assert.equal(calls.notices.length, 1);
      assert.ok(calls.notices[0].length > 0);
      if (phase === "pack") {
        assert.equal(element("packStatus").textContent, calls.notices[0]);
      }
    });
  }

  test(`${modeName} full meters still allow an actual cold-resistance extension`, () => {
    const { state, calls, api } = provisionFixture({ cozyMode });
    state.survival.warmUntil = 110;

    api.consumeProvision("pineTea");

    assert.equal(state.survival.warmUntil, 155);
    assert.equal(state.survival.hunger, 100);
    assert.equal(state.survival.stock.pineTea, 1);
    assert.equal(calls.saves, 1);
  });
}

for (const needs of [
  { temperature: 10, shivering: false },
  { temperature: 100, shivering: true },
]) {
  test(`Cozy hot food recovers ${needs.shivering ? "shivering" : "temperature"} despite full hunger and longer existing warmth`, () => {
    const { state, calls, api } = provisionFixture({ cozyMode: true });
    Object.assign(state.survival, needs);

    api.consumeProvision("pineTea");

    assert.equal(state.survival.shivering, false);
    assert.equal(state.survival.temperature, Math.max(35, needs.temperature));
    assert.equal(state.survival.hunger, 100);
    assert.equal(state.survival.warmUntil, 200);
    assert.equal(state.survival.stock.pineTea, 1);
    assert.equal(calls.saves, 1);
  });
}

test("Cozy warmth above the hot-food recovery threshold alone does not justify consuming food", () => {
  const { state, calls, api } = provisionFixture({ cozyMode: true });
  state.survival.temperature = 35;

  api.consumeProvision("pineTea");

  assert.equal(state.survival.stock.pineTea, 2);
  assert.equal(state.survival.temperature, 35);
  assert.equal(calls.saves, 0);
  assert.equal(calls.sparks, 0);
  assert.equal(calls.notices.length, 1);
});

test("full health refuses a bandage without changing inventory or saving", () => {
  const { state, calls, api } = provisionFixture();

  api.consumeProvision("bandage");

  assert.equal(state.player.hp, MAX_HP);
  assert.equal(state.survival.stock.bandage, 2);
  assert.equal(calls.saves, 0);
  assert.equal(calls.sparks, 0);
  assert.equal(calls.notices.length, 1);
});

test("out-of-stock provisions explain the shortage in the pack without applying effects", () => {
  const { state, calls, element, api } = provisionFixture({ phase: "pack" });
  state.survival.stock.pineTea = 0;
  state.survival.hunger = 20;
  state.survival.warmUntil = 0;

  api.consumeProvision("pineTea");

  assert.equal(state.survival.stock.pineTea, 0);
  assert.equal(state.survival.hunger, 20);
  assert.equal(state.survival.warmUntil, 0);
  assert.equal(calls.saves, 0);
  assert.equal(calls.sparks, 0);
  assert.deepEqual(calls.notices, ["No Pine Tea left."]);
  assert.equal(element("packStatus").textContent, "No Pine Tea left.");
});

test("capped healing and food report actual health and displayed fullness gains", () => {
  const { state, calls, api } = provisionFixture();
  state.player.hp = MAX_HP - 1;
  state.survival.hunger = 95.25;

  api.consumeProvision("tonic");

  assert.equal(state.player.hp, MAX_HP);
  assert.equal(state.survival.hunger, 100);
  assert.equal(state.survival.stock.tonic, 1);
  assert.equal(calls.saves, 1);
  assert.match(calls.notices.at(-1), /\b(?:Health|HP)\s*\+1\b/i);
  assert.match(calls.notices.at(-1), /\b(?:Fullness|Hunger)\s*\+4\b/i);
});

test("Cozy recovery food reports fullness including the recovery floor", () => {
  const { state, calls, api } = provisionFixture({ cozyMode: true });
  state.survival.hunger = 0.25;
  state.survival.temperature = 0;
  state.survival.shivering = true;

  api.consumeProvision("pineTea");

  assert.equal(state.survival.hunger, 25);
  assert.equal(state.survival.temperature, 35);
  assert.equal(state.survival.shivering, false);
  assert.equal(calls.saves, 1);
  assert.match(calls.notices.at(-1), /\b(?:Fullness|Hunger)\s*\+24\b/i);
});

test("New tea resistance reports its authored duration at a fractional world age", () => {
  const { state, calls, api } = provisionFixture();
  const age = 10.001;
  Object.assign(state.survival, { age, warmUntil: 0 });
  assert.ok(age + 55 - age > 55); // Binary rounding must not add a displayed second.
  api.consumeProvision("pineTea");
  assert.equal(state.survival.warmUntil, age + 55);
  assert.match(calls.notices.at(-1), /Cold resistance 55 s\.$/);
});
