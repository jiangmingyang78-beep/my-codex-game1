import assert from "node:assert/strict";
import { test } from "node:test";

const { createSurvivalStatusHud } = await (async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        getContext: () => ({
          fillRect() {},
          getImageData: (_x, _y, width, height) => ({
            data: new Uint8ClampedArray(width * height * 4),
          }),
          putImageData() {},
        }),
        toDataURL: () => "data:image/png;base64,",
      }),
    },
  });
  try {
    return await import("@/survival/survivalStatusHud.js");
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
})();

test("Survival HUD allocates a stock row list only when visible IDs change", () => {
  let rebuilds = 0;
  const list = {
    children: [],
    set innerHTML(html) {
      rebuilds++;
      this.children = Array.from(
        html.matchAll(/data-lookup-item="([^"]+)"[^]*?<b>([^<]+)<\/b>/g),
        ([, id, count]) => ({ id, lastElementChild: { textContent: count } }),
      );
    },
  };
  const rows = () =>
    list.children.map((row) => [row.id, row.lastElementChild.textContent]);
  const stock = { wood: 2, stone: 0, wheat: 0 };
  const state = {
    mode: "survival",
    survival: {
      stock,
      quickbar: [],
      research: [],
      age: 0,
      hunger: 100,
      temperature: 100,
    },
    player: {},
  };
  const biome = { name: "Pines" };
  const { survivalHud } = createSurvivalStatusHud(
    {
      $: (id) => (id === "stock" ? list : {}),
      basicStock: { stone: 1 },
      stockLabels: {
        wood: "Wood",
        stone: "Stone",
        wheat: "Wheat",
      },
      DAY_SECONDS: 192,
      getState: () => state,
      worldCell: () => ({ x: 0, y: 0 }),
      ecologyBiome: () => biome,
      habitatSummary: () => "Pines",
      technologies: {},
    },
    {},
    () => {},
  );

  const descriptor = Object.getOwnPropertyDescriptor(Array.prototype, "filter");
  let rowArrays = 0;
  Object.defineProperty(Array.prototype, "filter", {
    ...descriptor,
    value: function (...args) {
      if (this.length === 3 && this[0] === "wood" && this[2] === "wheat")
        rowArrays++;
      return Reflect.apply(descriptor.value, this, args);
    },
  });
  try {
    survivalHud();
    const first = list.children[0];
    assert.deepEqual(rows(), [
      ["wood", "2"],
      ["stone", "0"],
    ]);
    assert.equal(rowArrays, 1);
    for (let i = 0; i < 24; i++) {
      stock["wood"] = 3 + i;
      survivalHud();
    }
    assert.equal(list.children[0], first);
    assert.deepEqual(rows(), [
      ["wood", "26"],
      ["stone", "0"],
    ]);
    assert.equal(rebuilds, 1);
    assert.equal(rowArrays, 1);

    stock["wood"] = 0;
    stock["wheat"] = 1;
    survivalHud();
    assert.deepEqual(rows(), [
      ["stone", "0"],
      ["wheat", "1"],
    ]);
    assert.equal(rebuilds, 2);
    assert.equal(rowArrays, 2);

    stock["wheat"] = 0;
    survivalHud();
    assert.deepEqual(rows(), [["stone", "0"]]);
    assert.equal(rebuilds, 3);
    assert.equal(rowArrays, 3);
  } finally {
    Object.defineProperty(Array.prototype, "filter", descriptor);
  }
});
