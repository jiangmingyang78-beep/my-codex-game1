import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { dataFiles, loadGameData } from "@/core/gameData";
import { validateAuxiliaryData } from "../scripts/data-validation/auxiliary";

const dataDir = new URL("../src/frontend/src/data/", import.meta.url);
const coreNames = new Set(Object.keys(dataFiles).map((key) => `${key}.json`));
const tables = new Map(
  readdirSync(dataDir)
    .filter((name) => name.endsWith(".json") && !coreNames.has(name))
    .map((name) => [
      name,
      JSON.parse(readFileSync(new URL(name, dataDir), "utf8")),
    ]),
);
const validate = (inputs) =>
  validateAuxiliaryData(inputs, loadGameData(), dataFiles, () => ({
    width: 128,
    height: 128,
  }));

test("The checked-in auxiliary JSON tables pass semantic validation", () => {
  validate(tables);
});

const failures = [
  [
    "heroSprites.json",
    "lin_tinder.anims.walk.end",
    16,
    /lin_tinder\.anims\.walk\.end:.*integer/,
  ],
  [
    "heroSprites.json",
    "lin_tinder.frameWidth",
    30,
    /lin_tinder\.frameWidth: must divide/,
  ],
  [
    "equipmentIcons.json",
    "patterns.unknown_equipment",
    ".",
    /patterns\.unknown_equipment: unknown reference/,
  ],
  [
    "spriteArt.json",
    "0.pattern",
    "!",
    /\[0\]\.pattern\[0\]: unknown palette symbol/,
  ],
  [
    "adventureLandmarks.json",
    "mineRouteMarkers.placements.0.key",
    "missing-sign",
    /placements\[0\]\.key: expected one of/,
  ],
  [
    "survivalSprites.json",
    "ecologyItemArt.berry.0",
    "missing-template",
    /ecologyItemArt\.berry\[0\]: unknown reference/,
  ],
  [
    "survivalEcologyArt.json",
    "creature.fox.alternateFood",
    "missing-fish",
    /creature\.fox\.alternateFood: unknown reference/,
  ],
  [
    "combatFeelPresets.json",
    "telegraph.windupTimerMode",
    "reverse",
    /telegraph\.windupTimerMode: expected one of/,
  ],
  [
    "atmospherePresets.json",
    "nightTint.maxNightAlpha",
    1.1,
    /nightTint\.maxNightAlpha:.*\[0, 1\]/,
  ],
  [
    "survivalSfx.json",
    "dusk.0.type",
    "sinewave",
    /dusk\[0\]\.type: expected one of/,
  ],
  [
    "survivalParticles.json",
    "sparks.metal.layers.0.type",
    "sparkle",
    /sparks\.metal\.layers\[0\]\.type: expected one of/,
  ],
  [
    "survivalParticles.json",
    "ambient.snow.life",
    [9, 5],
    /ambient\.snow\.life\[1\]: maximum below minimum/,
  ],
  [
    "survivalParticles.json",
    "ambient.leaf.c0",
    ["$pick", "missing"],
    /ambient\.leaf\.c0\[1\]: expected one of palette/,
  ],
  ["survivalTerrain.json", "barkRects.0.0", 9, /barkRects\[0\]\[0\]:.*integer/],
  [
    "survivalConfig.json",
    "technologies.herbalism.requires",
    "distilling",
    /technologies\.distilling\.requires: technology prerequisite cycle/,
  ],
  [
    "survivalConfig.json",
    "plans.floor.cost.wood",
    -1,
    /plans\.floor\.cost\.wood:.*integer/,
  ],
  ["elements.json", "stepSec", 0, /stepSec: expected a finite number/],
  [
    "tensionDirector.json",
    "build.fallback.0",
    "missing-enemy",
    /build\.fallback\[0\]: unknown reference/,
  ],
  [
    "tensionDirector.json",
    "reward.0.itemId",
    "missing-item",
    /reward\[0\]\.itemId: unknown reference/,
  ],
  [
    "worldOverrides.json",
    "addedSpawns",
    [{ id: "broken-test", tx: -1, ty: 0, enemyId: "snow_weasel" }],
    /addedSpawns\.0: Position is on a blocked tile or outside the map/,
  ],
];

for (const [name, path, badValue, message] of failures) {
  test(`${name} rejects ${path}`, () => {
    const inputs = new Map(tables);
    const data = structuredClone(inputs.get(name));
    const segments = path.split(".");
    const field = segments.pop();
    const parent = segments.reduce((entry, key) => entry[key], data);
    parent[field] = badValue;
    inputs.set(name, data);

    assert.throws(
      () => validate(inputs),
      (error) => {
        assert.ok(
          error.message.startsWith(`${name}.`) ||
            error.message.startsWith(`${name}[`),
          error.message,
        );
        assert.match(error.message, message);
        return true;
      },
    );
  });
}
