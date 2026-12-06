import assert from "node:assert/strict";
import test from "node:test";
import { settleFolkloreEncounter } from "@/systems/myth/mythEncounters";
import { readMythState } from "@/systems/myth/mythState";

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
