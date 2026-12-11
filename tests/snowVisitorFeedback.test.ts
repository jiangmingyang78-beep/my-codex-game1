import assert from "node:assert/strict";
import test from "node:test";
import { settleFolkloreEncounter } from "@/systems/myth/mythEncounters";
import { readMythState } from "@/systems/myth/mythState";
import { createSnowVisitorHint } from "@/survival/snowVisitorHint.js";

test("a snow visit identifies how it was warded without changing cost or loot", () => {
  for (const [light, ofuda, cost, message] of [
    [true, 2, 0, /^The lit hearth protected you\./],
    [false, 2, 1, /^Spent 1 Ofuda Talisman\./],
    [false, 0, 0, /turned the dark camp bitterly cold/],
  ] as const) {
    const myth = readMythState();
    const stock = { ofuda };
    const context = {
      seed: 73,
      day: 4,
      season: "winter",
      x: 6,
      y: 16,
      light,
      daring: false,
      trueClue: false,
    };
    const result = settleFolkloreEncounter(myth, stock, "yuki_knock", context);
    assert.ok(result);
    assert.match(result.message, message);
    assert.equal(stock.ofuda, ofuda - cost);
    assert.equal(result.loot?.yuki_marrow, light || cost ? 1 : undefined);
    assert.equal(result.warmth, light || cost ? undefined : -20);
    const restored = readMythState(JSON.parse(JSON.stringify(myth)));
    assert.equal(
      settleFolkloreEncounter(restored, stock, "yuki_knock", context),
      null,
    );
    assert.equal(stock.ofuda, ofuda - cost);
  }
});

test("a posted snow visit adjusts its plan as current protection crosses 12 fuel", () => {
  const writes: string[] = [];
  const hint = {
    hidden: true,
    set textContent(value: string) {
      writes.push(value);
    },
  };
  const survival = {
    generationVersion: 6,
    seed: 73,
    fuel: 11.9,
    stock: { ofuda: 0 },
    myth: readMythState(),
  };
  const paint = createSnowVisitorHint({
    survival,
    weatherMods: { blizzard: true },
    obstacleVersion: 0,
    survivalCamp: { x: 6, y: 16 },
    navigation: { solid: () => false },
    featureAt: () => false,
    $: () => hint,
  });
  const render = () => paint(4, { id: "winter" }, "night");
  render();
  assert.equal(hint.hidden, false);
  assert.match(writes[0], /No Ofuda Talisman/);
  survival.stock.ofuda = 1;
  render();
  assert.match(writes[1], /Visiting now spends 1 Ofuda Talisman/);
  survival.fuel = 12;
  render();
  assert.match(writes[2], /hearth protects you/);
  render();
  assert.equal(writes.length, 3);
});
