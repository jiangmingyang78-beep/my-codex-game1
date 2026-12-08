import {
  boolean,
  dict,
  fields,
  invalid,
  list,
  nonnegative,
  number,
  oneOf,
  optional,
  positive,
  record,
  shape,
  string,
} from "@/core/schemaChecks";
import {
  SURVIVAL_BIOMES,
  SURVIVAL_TILE_SIZE,
} from "@/systems/survival/survivalBiomes";
import {
  entryList,
  hex,
  idIn,
  keyed,
  paletteInk,
  pixelRows,
  pixels,
  tuple,
} from "./checks";

const numericPair = tuple(number(), number());

export function validateTerrainArt(value: unknown, path: string) {
  const terrain = record(value, path);
  list(list(number(0, 15, true), 4, 4), 4, 4)(terrain.bayer, `${path}.bayer`);
  list(
    list(hex, 5, 5),
    SURVIVAL_BIOMES.length,
    SURVIVAL_BIOMES.length,
  )(terrain.treePalettes, `${path}.treePalettes`);
  list(hex, 6, 6)(terrain.waterRamp, `${path}.waterRamp`);
  const thresholds = entryList(
    terrain.waterThresholds,
    `${path}.waterThresholds`,
  );
  list(number(), 4, 4)(thresholds, `${path}.waterThresholds`);
  thresholds.forEach((entry, i) => {
    if (i > 0 && Number(thresholds[i - 1]) >= Number(entry))
      invalid(`${path}.waterThresholds[${i}]`, "must be in increasing order");
  });
  const canopy = (kind: string) =>
    list(
      tuple(
        oneOf(kind),
        number(),
        number(),
        number(0, 2, true),
        positive,
        positive,
      ),
      1,
    );
  shape({ tri: canopy("tri"), ell: canopy("ell") })(
    terrain.canopyLayers,
    `${path}.canopyLayers`,
  );
  const barkPalette = entryList(terrain.barkPalette, `${path}.barkPalette`, 1);
  list(hex)(barkPalette, `${path}.barkPalette`);
  list(
    tuple(
      number(0, barkPalette.length - 1, true),
      number(),
      number(),
      positive,
      positive,
    ),
    1,
  )(terrain.barkRects, `${path}.barkRects`);
  tuple(
    tuple(zero, minus),
    tuple(plus, zero),
    tuple(zero, plus),
    tuple(minus, zero),
  )(terrain.edgeDirs, `${path}.edgeDirs`);
  list(tuple(nonnegative, positive), 1)(
    terrain.tuftBlades,
    `${path}.tuftBlades`,
  );
  list(number(), 1)(terrain.flameHeights, `${path}.flameHeights`);
  numericPair(terrain.treeOrigin, `${path}.treeOrigin`);
  validateTerrainPatterns(terrain, path);
}

function validateTerrainPatterns(
  terrain: Record<string, unknown>,
  path: string,
) {
  const noise = list(list(number(0, 255, true), 16, 16), 16, 16);
  noise(terrain.blueNoise, `${path}.blueNoise`);
  const ranks = new Set(
    entryList(terrain.blueNoise, `${path}.blueNoise`).flat(),
  );
  if (ranks.size !== 256)
    invalid(`${path}.blueNoise`, "must hold each rank 0-255 exactly once");
  const period = number(1, 16, true);
  shape({
    periodTiles: period,
    waves: list(tuple(number(), number(), positive, number(), number()), 1),
    dither: nonnegative,
    glint: nonnegative,
  })(terrain.waterPattern, `${path}.waterPattern`);
  shape({
    periodTiles: period,
    octaves: list(tuple(number(1, 64, true), positive), 1),
    bands: list(number(0, 1), 4, 4),
    dither: nonnegative,
  })(terrain.groundPattern, `${path}.groundPattern`);
  list(number(0, 1), 1, 8)(terrain.edgeFringe, `${path}.edgeFringe`);
}

const minus = number(-1, -1);
const zero = number(0, 0);
const plus = number(1, 1);
