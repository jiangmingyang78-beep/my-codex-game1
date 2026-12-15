import assert from "node:assert/strict";
import { test } from "node:test";
import { createHudOverlay } from "@/survival/hudOverlay.js";

test("seal counter preserves stable text and uses the existing DOM children", () => {
  let caption = "";
  const writes = [];
  const active = [];
  const children = {
    length: 3,
    ...Object.fromEntries(
      [0, 1, 2].map((i) => [
        i,
        {
          classList: {
            toggle(_name, value) {
              active[i] = value;
            },
          },
        },
      ]),
    ),
  };
  const nodes = {
    hearts: { setAttribute() {}, children: [] },
    count: {
      get textContent() {
        return caption;
      },
      set textContent(value) {
        writes.push(value);
        caption = value;
      },
    },
    seals: { children },
  };
  const state = { player: { hp: 6 }, lit: new Set() };
  const { renderHud } = createHudOverlay({
    $: (name) => nodes[name],
    altars: ["ash", "wood", "frost"].map((sealId) => ({ sealId })),
    getState: () => state,
    itemValue: (_kind, value) => value,
    maxHealth: () => 6,
    updateGearHud() {},
    renderAdventureQuests() {},
  });
  renderHud();
  const from = Array.from;
  let copies = 0;
  Array.from = new Proxy(from, {
    apply(target, self, args) {
      if (args[0] === children) copies++;
      return Reflect.apply(target, self, args);
    },
  });
  try {
    for (let i = 0; i < 24; i++) renderHud();
  } finally {
    Array.from = from;
  }
  assert.equal(copies, 0);
  assert.deepEqual(writes, ["0 / 3"]);
  assert.deepEqual(active, [false, false, false]);

  state.lit.add("wood");
  renderHud();
  state.lit.clear();
  state.lit.add("frost");
  renderHud();
  assert.deepEqual(writes, ["0 / 3", "1 / 3"]);
  assert.deepEqual(active, [false, false, true]);
});
