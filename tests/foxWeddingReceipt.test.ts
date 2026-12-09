import assert from "node:assert/strict";
import test from "node:test";
import { settleFolkloreEncounter } from "@/systems/myth/mythEncounters";
import { readMythState } from "@/systems/myth/mythState";

test("the genuine fox procession names the two settled rewards only once", () => {
  const myth = readMythState();
  const pack = {};
  const visit = {
    day: 1,
    seed: 52,
    x: 15,
    y: 21,
    season: "mild",
    light: false,
    daring: false,
    trueClue: true,
  };
  assert.deepEqual(
    settleFolkloreEncounter(myth, pack, "kitsune_parade", visit),
    {
      message:
        "The true fox procession left 1 Kitsunebi Dust and 1 Washi Paper on the ground.",
      loot: { kitsunebi_dust: 1, washi_paper: 1 },
    },
  );
  assert.deepEqual(pack, {});
  const restored = readMythState(JSON.parse(JSON.stringify(myth)));
  assert.equal(
    settleFolkloreEncounter(restored, pack, "kitsune_parade", visit),
    null,
  );
  assert.deepEqual(
    settleFolkloreEncounter(readMythState(), pack, "kitsune_parade", {
      ...visit,
      trueClue: false,
    }),
    {
      message: "A false fox procession led you into deep snow.",
      sanity: -12,
    },
  );
});
