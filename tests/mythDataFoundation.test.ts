import assert from "node:assert/strict";
import test from "node:test";
import { validateGameData } from "@/core/dataValidator";
import { dataFiles } from "@/core/gameData";
import { LookupIndex } from "@/core/lookupIndex";
import { serializeWorld } from "@/core/rleSaveCodec";
import { exportSurvivalFile, parseSurvivalFile } from "@/core/survivalSaveTransfer";
import { indexMythSources } from "@/systems/myth/mythLookup";
import { readMythState } from "@/systems/myth/mythState";

test("myth data uses real item references and identifies bad authored entries", () => {
  assert.ok(validateGameData(dataFiles).items.has("peachwood_core"));

  const bad = structuredClone(dataFiles);
  bad.mythTrees[0].tradition = "fr";
  bad.mythTrees[0].effect.warmthRadius = -2;
  bad.mythTrees[0].biomes = [12];
  assert.throws(() => validateGameData(bad), (error: Error) => {
    assert.match(error.message, /mythTrees\.json\[0\]\.tradition.*entry fusang_sapling/);
    assert.match(error.message, /mythTrees\.json\[0\]\.biomes\[0\]/);
    assert.match(error.message, /mythTrees\.json\[0\]\.effect\.warmthRadius/);
    return true;
  });

  const badDrop = structuredClone(dataFiles);
  badDrop.mythTrees[0].drops[0].itemId = "feather";
  assert.throws(() => validateGameData(badDrop), {
    message: /mythTrees\.json\[0\]\.drops\[0\]\.itemId: unknown id feather \(entry fusang_sapling\)/,
  });

  const duplicate = structuredClone(dataFiles);
  duplicate.mythEvents.push(duplicate.mythEvents[0]);
  assert.throws(() => validateGameData(duplicate), /duplicate id kitsune_sunshower/);
});

test("myth state is deterministic and round-trips through the Survival file format", () => {
  assert.deepEqual(readMythState(), { version: 1 });
  const myth = readMythState({
    version: 1,
    treesByTile: { "-2,16": { lastHarvestDay: 4 } },
    facilitiesByTile: { "4,6": { id: "taiping_vat", water: 2 } },
    xirangTiles: { "5,6": true },
    equipment: { vajra_rod: { charges: 3 }, agni_diya: { fuelSec: 90, lit: true } },
    weatherBias: { current: 0, pending: { day: 6, value: -1 } },
    activeWeather: { id: "hyakki_mist", endsAtAgeSec: 600 },
    completedEncounters: { "jingwei_silt@1,-2": true },
    dailyClaims: { day: 4, claims: { agni_flicker: true } },
  });
  const checkpoint = serializeWorld({
    version: 8,
    hero: { x: 5, y: 16, hp: 6 },
    survival: { seed: 52, age: 200, stock: {}, plots: {}, builds: {}, animals: [], myth },
  }, {});
  const decoded = parseSurvivalFile(exportSurvivalFile(checkpoint, null), null);
  assert.equal(decoded.id, "52");
  assert.deepEqual(decoded.payload, checkpoint);
  assert.throws(() => readMythState({ version: 2 }), /survival\.myth\.version/);
  assert.throws(
    () => readMythState({ version: 1, xirangTiles: { "05,0": true } }),
    /invalid world tile/,
  );
  assert.throws(
    () => readMythState({ version: 1, facilitiesByTile: { "4,6": { id: "taiping_vat", water: 4 } } }),
    /survival\.myth\.facilitiesByTile\.4,6\.water/,
  );
});

test("the reverse index publishes registered myth sources and reusable recipe usages", () => {
  const index = new LookupIndex();
  indexMythSources(index, new Set(), new Set());
  assert.deepEqual(index.get("xirang_silt", "sources"), []);
  indexMythSources(
    index,
    new Set(["parijata_tree"]),
    new Set(["jingwei_silt", "kitsune_parade"]),
  );
  index.recipe("Test offering", { xirang_silt: 1, soma_dew: 1, washi_paper: 1 }, {});
  for (const [item, source] of [
    ["xirang_silt", "Jingwei's Shoal"],
    ["soma_dew", "Parijata"],
    ["washi_paper", "Fox Wedding Lanterns"],
  ]) {
    assert.equal(index.get(item, "sources")[0]?.label, source);
    assert.equal(index.get(item, "uses")[0]?.label, "Test offering");
  }
});
