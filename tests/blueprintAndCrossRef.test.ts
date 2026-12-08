import assert from "node:assert/strict";
import { dataFiles, loadGameData } from "@/core/gameData";
import { resolveBlueprints } from "@/core/schema/blueprintResolver";
import { validateCrossReferences } from "@/core/schema/crossRefGraph";
import { prepareBlueprints } from "@/core/schema/prepareBlueprints";
import authored from "@/data/enemies.json";
import { it } from "./fixtures/it";

it("blueprints resolve forward and multi-level inheritance, with detached output", () => {
  const rows = [
    { id: "third", extends: "second", attack: { enforce: true }, drops: { $append: [{ itemId: "ore", count: 1 }] } },
    { id: "first", attack: { damage: 2, pace: { active: 3 } }, drops: ["plain", { id: "herb", count: 2 }, { itemId: "berry", count: 3 }, ["exact"]] },
    { id: "second", extends: "first", attack: { pace: { recover: 4 } }, drops: {
      $remove: ["plain", { id: "herb" }, { itemId: "berry" }, ["exact"]],
      $append: [{ id: "stone", count: 2 }],
    } },
    { id: "replace", extends: "first", drops: [] },
  ];
  const before = structuredClone(rows);
  const [third, first, second, replace] = resolveBlueprints(rows, "enemies.json.enemies");
  assert.deepEqual(third, { id: "third", attack: { damage: 2, pace: { active: 3, recover: 4 }, enforce: true },
    drops: [{ id: "stone", count: 2 }, { itemId: "ore", count: 1 }] });
  assert.deepEqual(replace.drops, []);
  assert.notEqual(third.attack, second.attack);
  assert.notEqual((third.drops as unknown[])[0], (second.drops as unknown[])[0]);
  assert.notEqual(first.attack, rows[1].attack);
  assert.deepEqual(rows, before);
});

it("blueprints report the closing cycle and missing base with full paths", () => {
  const rows = [{ id: "A", extends: "B" }, { id: "B", extends: "C" }];
  assert.throws(() => resolveBlueprints(rows, "test"), /test\[1\]\.extends: missing blueprint: A -> B -> C/);
  assert.throws(
    () => resolveBlueprints([...rows, { id: "C", extends: "A" }], "test"),
    /test\[2\]\.extends: blueprint cycle: A -> B -> C -> A/,
  );
  assert.throws(
    () => resolveBlueprints([{ id: "base", drops: {} }, { id: "child", extends: "base", drops: { $append: [] } }], "test"),
    /test\[1\]\.drops: array patch requires an inherited array/,
  );
});

it("blueprints support keyed survival recipes and named equipment", () => {
  const resolved = prepareBlueprints({
    mythEquipment: [{ id: "base", parameters: { fuel: 1, light: 2 } }, { id: "derived", extends: "base", parameters: { fuel: 3 } }],
    survivalRecipes: { base: { cost: { wood: 1 }, materials: ["wood"] },
      derived: { extends: "base", cost: { stone: 1 }, materials: { $append: ["stone"] } } },
  });
  assert.deepEqual(resolved.mythEquipment[1], { id: "derived", parameters: { fuel: 3, light: 2 } });
  assert.deepEqual(resolved.survivalRecipes.derived, { cost: { wood: 1, stone: 1 }, materials: ["wood", "stone"] });
});

it("the graph reports duplicates, all references to removed items, and unreferenced entries", () => {
  const original = validateCrossReferences(dataFiles);
  const touched = original.edges.filter((edge) => edge.to.some((node) => node.domain === "items"));
  const ids = new Set(touched.map(({ id }) => id));
  assert.ok(ids.has("berry"));
  for (const id of ids) {
    const items = dataFiles.items.items.filter((row) => row.id !== id);
    const result = validateCrossReferences({ ...dataFiles, items: { items } });
    const expectedPaths = new Set(touched.filter((edge) => edge.id === id).map((edge) => edge.from));
    assert.deepEqual(new Set(result.dangling.map(({ path, detail }) => {
      assert.equal(detail, `unknown id ${id}`);
      return path;
    })), expectedPaths, id);
  }

  const graph = validateCrossReferences({
    items: { items: [{ id: "duplicate" }, { id: "duplicate" }, { id: "orphan" }] },
    recipes: { recipes: [{ id: "r", inputs: { gone: 1 }, output: { type: "item", id: "new" } }] },
    enemies: { enemies: [{ id: "e", drops: [{ itemId: "gone" }] }] },
    tiles: { path: 1 },
    inkAbility: { tileBaseLuma: { absent: 0.1 } },
  });
  assert.deepEqual(graph.duplicates.map(({ path }) => path), ["items.json.items[1].id"]);
  assert.deepEqual(graph.dangling.map(({ path }) => path), [
    "recipes.json.recipes[0].inputs.gone", "recipes.json.recipes[0].output.id",
    "enemies.json.enemies[0].drops[0].itemId", "inkAbility.json.tileBaseLuma.absent",
  ]);
  assert.ok(graph.orphans.some(({ domain, id }) => domain === "items" && id === "orphan"));
});

it("the two authored pilot enemies materialize exactly as in A2", () => {
  const rows = resolveBlueprints(authored.enemies, "enemies.json.enemies");
  const graph = validateCrossReferences({ ...dataFiles, enemies: { ...authored, enemies: rows } }, { enemies: authored });
  for (const expected of a2Enemies) {
    assert.deepEqual(rows.find(({ id }) => id === expected.id), expected);
    assert.deepEqual(loadGameData().enemies.get(expected.id), expected);
    assert.ok(graph.edges.some(({ from, to }) => from.endsWith(".extends") && to[0]?.id === bases[expected.id]));
  }
});

const bases: Record<string, string> = { frost_rat: "snow_weasel", scarred_alpha: "ash_wolf" };
const a2Enemies = [
  {
    id: "frost_rat",
    "elementResistance": {
      "chill": 1
    },
    "faction": "beast",
    "name": "Frost Rat",
    "regionIds": [
      "camp_edge"
    ],
    "scope": "shared",
    "seedType": "lunge",
    "maxHp": 1,
    "attackDamage": 1,
    "moveSpeedPxPerSec": 78,
    "attack": {
      "type": "lunge",
      "triggerTiles": 2.4,
      "windupSec": 0.25,
      "distanceTiles": 1.5,
      "dashDurationSec": 0.18,
      "recoverSec": 0.55
    },
    "drops": [
      {
        "itemId": "berry",
        "count": 1,
        "probability": 0.25
      }
    ]
  },
  {
    id: "scarred_alpha",
    "faction": "beast",
    "territoryRadius": 10,
    "name": "Scarred Alpha",
    "scope": "adventure_only",
    "specialKey": "pack_howl",
    "regionIds": [
      "burnt_caravan"
    ],
    "seedType": "lunge",
    "maxHp": 12,
    "attackDamage": 2,
    "moveSpeedPxPerSec": 80,
    "attack": {
      "delayedSlash": true,
      "type": "lunge",
      "triggerTiles": 4.5,
      "windupSec": 0.4,
      "distanceTiles": 3.2,
      "dashDurationSec": 0.24,
      "recoverSec": 0.65
    },
    "drops": [
      {
        "itemId": "pelt",
        "count": 3,
        "probability": 1
      },
      {
        "itemId": "raw_meat",
        "count": 2,
        "probability": 1
      }
    ]
  }
];
