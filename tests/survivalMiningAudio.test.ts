import assert from "node:assert/strict";
import test from "node:test";
import { createFarmTerrainTools } from "@/survival/farmTerrainTools.js";

for (const [material, upgraded, expected] of [
  ["copper", false, ["stone", "stone", "copperBreak"]],
  ["copper", true, ["stone", "copperBreak"]],
  ["iron", false, ["stone", "stone", "stone"]],
  ["stone", false, ["stone", "stone", "stone"]],
] as const) {
  test(`Only the last copper hit plays the metal tail (${material}, upgraded=${upgraded})`, () => {
    const world = [[6]];
    const feedback: unknown[][] = [];
    const cues: string[] = [];
    const loot: Record<string, number>[] = [];
    const noop = () => {};
    const terrain = createFarmTerrainTools(
      {
        world,
        removedResources: new Set(),
        stockLabels: { stone: "Stone", copper: "Copper", iron: "Iron" },
        incrementObstacleVersion: noop,
        invalidateMiniLayer: noop,
        invalidateEdge: noop,
        groundTile: () => 1,
        setMessage: noop,
        sound: (cue: string) => {
          cues.push(cue);
          feedback.push(["sound", cue]);
        },
        sparks: (...args: unknown[]) => feedback.push(["sparks", ...args]),
        impact: (...args: unknown[]) => feedback.push(["impact", ...args]),
        actionAt: noop,
        rockMaterial: () => material,
        oreTypes: { copper: { name: "Copper" }, iron: { name: "Iron" } },
        rockArt: { chipColor: () => "#aabbcc" },
        harvestResource: () => ({
          tool: "pick",
          hits: 3,
          product: "stone",
          count: 2,
        }),
        dropGroundItems: (_: unknown, items: Record<string, number>) =>
          loot.push(items),
      },
      { naturalHits: new Map(), nextWork: 0 },
      {},
    );
    const survival = { removed: [] };
    for (let tick = 0; tick < expected.length; tick += 1) {
      terrain.actAxe(survival, tick, 0, 0, 0, { x: 8, y: 8 }, 6, {
        copperPick: Number(upgraded),
      });
    }
    assert.deepEqual(cues, expected);
    assert.deepEqual(
      feedback,
      expected.flatMap((cue, i) => [
        [
          "sparks",
          8,
          6,
          "#aabbcc",
          i === expected.length - 1 ? 15 : 8,
          "stone",
        ],
        ["sound", cue],
        ["impact", "strike", 8, 8, 0, 0],
      ]),
    );
    assert.deepEqual(loot, [
      { stone: 2, ...(material === "stone" ? {} : { [material]: 1 }) },
    ]);
    assert.deepEqual(world, [[1]]);
  });
}

test("Ordinary trees play wood on both chopping and felling", () => {
  const cues: string[] = [];
  const world = [[0]];
  const noop = () => {};
  const terrain = createFarmTerrainTools(
    {
      world,
      getState: () => ({ plantRegistry: new Map(), dailyClock: { day: 1 } }),
      harvestResource: () => ({ tool: "axe", hits: 2, product: "wood", count: 1 }),
      stockLabels: { wood: "Wood", seed: "Seed" },
      sound: (cue: string) => cues.push(cue),
      actionAt: noop,
      sparks: noop,
      impact: noop,
      setMessage: noop,
      incrementObstacleVersion: noop,
      groundTile: () => 1,
      invalidateMiniLayer: noop,
      invalidateEdge: noop,
      dropGroundItems: noop,
    },
    { naturalHits: new Map(), nextWork: 0 },
    {},
  );
  const survival = { removed: [], age: 0 };
  for (const tick of [0, 1]) {
    terrain.actAxe(survival, tick, 0, 0, 0, { x: 8, y: 8 }, 0, {});
  }
  assert.deepEqual(cues, ["wood", "wood"]);
  assert.deepEqual(world, [[1]]);
});
