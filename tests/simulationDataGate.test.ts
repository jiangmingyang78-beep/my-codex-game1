import assert from "node:assert/strict";
import { test } from "node:test";
import { dataFiles } from "@/core/gameData";
import { validateGameData } from "@/core/dataValidator";

test("validated registries expose the existing data on all five domains", () => {
  const data = validateGameData(dataFiles);
  assert.ok(data.items.has("wood"));
  assert.ok(data.recipes.size > 0);
  assert.deepEqual(data.tiles.get("door"), { id: "door", code: 5 });
  assert.equal(data.lootTables.get("enemy:snow_weasel")?.kind, "independent");
  assert.equal(data.lootTables.get("iceFishing")?.kind, "weighted");
  assert.equal(data.events.get("pocket_sun")?.kind, "memory");
});

test("schema validation lists missing fields and out-of-range values together", () => {
  const files = structuredClone(dataFiles);
  const { id } = files.items.items[0];
  Reflect.deleteProperty(files.items.items[0], "name");
  files.enemies.enemies[0].drops[0].probability = -1;
  files.iceFishingLoot.catches[0].weight = 0;
  files.tiles.door = 300;
  assert.throws(() => validateGameData(files), (error: Error) => {
    assert.ok(error.message.includes(`items.json.items[0].name: expected a nonempty string (entry ${id})`));
    assert.match(error.message, /enemies\.json\.enemies\[0\]\.drops\[0\]\.probability:.*snow_weasel/);
    assert.match(error.message, /iceFishingLoot\.json\.catches\[0\]\.weight:.*glowIcefish/);
    assert.match(error.message, /tiles\.json\.door:/);
    return true;
  });
});

test("registry validation collects duplicate identifiers and dangling references", () => {
  const files = structuredClone(dataFiles);
  files.campfireEvents.nodes[1].id = files.campfireEvents.nodes[0].id;
  files.tiles.door = files.tiles.floor;
  Object.assign(files.recipes.recipes[0].inputs, { missing_ingredient: 1 });
  files.enemies.enemies[0].drops[0].itemId = "missing_drop";
  assert.throws(() => validateGameData(files), (error: Error) => {
    assert.match(error.message, /campfireEvents\.json\.nodes\[1\]\.id: duplicate id pocket_sun/);
    assert.match(error.message, /tiles\.json\.door: duplicate tile code 4/);
    assert.match(error.message, /recipes\.json\.recipes\[0\]\.inputs\.missing_ingredient:.*entry/);
    assert.match(error.message, /enemies\.json\.enemies\[0\]\.drops\[0\]\.itemId:.*snow_weasel/);
    return true;
  });
});
