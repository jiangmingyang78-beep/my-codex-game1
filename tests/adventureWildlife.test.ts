import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { wildlifeRegistry } from "../src/frontend/src/game/world/wildlifeRegistry";

// Original draw order and argument lists from AdventureWildlife at 49eef27.
type Inputs = Parameters<ReturnType<typeof wildlifeRegistry>[number]["create"]>;
const scene = { tag: "scene" } as unknown as Inputs[0];
const world = { tag: "world" } as unknown as Inputs[1];
const balance = { tag: "balance" } as unknown as Inputs[2];
const gen = { tag: "gen" } as unknown as Inputs[3];
const expected = (reducedMotion: boolean) => [
  ["createFrostbarkNuthatch", scene, world, gen, reducedMotion],
  ["createFrostquillPorcupine", scene, world, gen, reducedMotion],
  ["createEmbercrestCrossbill", scene, world, gen, reducedMotion],
  ["createMarshglassSnail", scene, world, gen, reducedMotion],
  ["createSootstripeShrewView", scene, world, gen, reducedMotion],
  ["createEmbertailMidge", scene, world, gen, reducedMotion],
  ["createMilldustSilverfish", scene, world, gen, reducedMotion],
  ["createEmberwingWallcreeper", scene, world, gen],
  ["createSlatehornChamois", scene, world, gen, reducedMotion],
  ["createCairncollarThrush", scene, world, gen, reducedMotion],
  ["createReedbankMuskrat", scene, world, gen, reducedMotion],
  ["createCinderbrowWren", scene, world, gen],
  ["createCopperbarkPillbug", scene, world, gen],
  ["createRimewireStonefly", scene, world, gen],
  ["createAmbercrestWaxwing", scene, world, gen],
  ["createBarkstripeChipmunk", scene, world, gen],
  ["createSnowmantleGoshawk", scene, world, gen],
  ["createSnowSpringtails", scene, world, gen],
  ["createRimefaceOwl", scene, world, gen],
  ["createCranberryRedpoll", scene, world, gen],
  ["createSilverlegSnowFly", scene, world, gen],
  ["createDuskstepReindeer", scene, world, balance, gen],
  ["createRimebackWolverine", scene, world, gen],
  ["createCopperthroatAccentor", scene, world, gen],
  ["createSilverboughGlider", scene, world, gen],
  ["createSlatebackTreecreeper", scene, world, gen],
  ["createSableScorpionfly", scene, world, gen],
  ["createAshcapJay", scene, world, gen],
  ["createRuskbankMink", scene, world, gen],
  ["createRustcrestMerganser", scene, world, gen],
  ["createSpecklefinBurbot", scene, world, gen],
  ["createTincrestSturgeon", scene, world, gen],
  ["createAldercrestGrouse", scene, world, gen],
  ["createTawnybankLemming", scene, world, gen],
  ["createSlateglintSnowfinch", scene, world, gen],
  ["createSootscaleSkink", scene, world, gen],
  ["createAshneedleTwigMimic", scene, world, gen],
  ["createSootgoldSalamander", scene, world, gen],
  ["createSootlaceWinterGnat", scene, world, gen],
  ["createSnowbellCranefly", scene, world, gen, reducedMotion],
  ["createPinemaskBadger", scene, world, gen],
  ["createGalestripeShrike", scene, world, gen],
  ["createIronpurlWeta", scene, world, gen],
  ["createFrostbristleBoar", scene, world, gen],
  ["createFrostveinLeafhopper", scene, world, gen, reducedMotion],
  ["createPeatcrestSnipe", scene, world, gen],
  ["createSlatecrestSandpiper", scene, world, gen, reducedMotion],
  ["createOchrecrestLark", scene, world, gen],
  ["createCoppercapKinglet", scene, world, gen],
  ["createRimecrestKestrel", scene, world, gen],
  ["createRimecollarJackdaw", scene, world, gen],
  ["createSilveroarBoatman", scene, world, gen],
  ["createSiltcurlScud", scene, world, gen],
  ["createSlatecaseCaddisfly", scene, world, gen],
  ["createSlatebackIceCrawler", scene, world, gen],
  ["createAshstripeBadger", scene, world, gen],
  ["createPinecacheNutcracker", scene, world, gen],
  ["createBlueglassIceWorm", scene, world, gen],
  ["createPearlthroatDipper", scene, world, gen],
  ["createAmberveilLacewing", scene, world, gen],
  ["createAmberfanHoopoe", scene, world, gen],
  ["createAmberlineNewt", scene, world, gen, reducedMotion],
  ["createVioletfinGrayling", scene, world, gen],
  ["createRimfinSculpin", scene, world, gen, reducedMotion],
  ["createRosepineGrosbeak", scene, world, gen],
  ["createRosewhiskerSnowMole", scene, world, gen],
  ["createCinderglassRockDove", scene, world, gen],
  ["createCinderseamEarwig", scene, world, gen],
  ["createWillowbackMoose", scene, world, gen],
  ["createBlushtrailLongtail", scene, world, gen],
  ["createRussetbandWoollyBear", scene, world, gen],
  ["createCoalstripeCarpenterAnt", scene, world, gen],
  ["createBrassclawPseudoscorpion", scene, world, gen],
  ["createPineglassWaterStrider", scene, world, gen],
  ["createChalkveilLichenMoth", scene, world, gen],
  ["createBoglaceLaceBug", scene, world, gen, reducedMotion],
  ["createAmberbankWagtail", scene, world, gen, reducedMotion],
  ["createSilverseamLonghorn", scene, world, gen],
  ["createCindercoilCentipede", scene, world, gen],
];

test("every Adventure wildlife export is registered once in the original draw order", () => {
  const directory = "src/frontend/src/game/wildlife";
  const ids: string[] = [];
  const calls: unknown[][] = [];
  const files = readdirSync(directory).filter((name) => name.endsWith(".ts"));
  const modules = Object.fromEntries(
    files.reverse().map((name) => {
      const source = readFileSync(join(directory, name), "utf8");
      const exports = Array.from(
        source.matchAll(/export function (create\w+)\(/g),
        ([, id]) => {
          ids.push(id);
          return [
            id,
            (...args: unknown[]) => {
              calls.push([id, ...args]);
              return null;
            },
          ];
        },
      );
      assert.ok(exports.length, name);
      return [name, Object.fromEntries(exports)];
    }),
  );
  const registry = wildlifeRegistry(modules);
  assert.equal(ids.length, 79);
  assert.equal(new Set(ids).size, 79);
  assert.deepEqual(registry.map(({ id }) => id).sort(), ids.sort());
  for (const reducedMotion of [false, true]) {
    calls.length = 0;
    for (const entry of registry) {
      assert.equal(
        entry.create(scene, world, balance, gen, reducedMotion),
        null,
      );
    }
    assert.deepEqual(calls, expected(reducedMotion));
  }
});
