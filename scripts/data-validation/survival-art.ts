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

export type Catalog = ReadonlyMap<string, ReadonlySet<string>>;

export function validateEcologyArt(
  value: unknown,
  path: string,
  catalog: Catalog,
) {
  const { wildPlant, vein, creature } = record(value, path);
  const inGroup = (group: string) =>
    idIn(catalog.get(group) ?? new Set<string>());
  keyed(vein, `${path}.vein`, inGroup("vein"), shape({ color: hex }));
  keyed(wildPlant, `${path}.wildPlant`, inGroup("wildPlant"), (entry, p) => {
    shape({ art: string, color: hex })(entry, p);
    pixels(pixelRows(record(entry, p).art, `${p}.art`), "bcl", `${p}.art`);
  });
  keyed(creature, `${path}.creature`, inGroup("creature"), (entry, p) => {
    const stock = inGroup("stock");
    shape({
      art: string,
      color: hex,
      food: stock,
      alternateFood: optional(stock),
      yield: stock,
      time: positive,
      hover: optional(boolean),
    })(entry, p);
    pixels(pixelRows(record(entry, p).art, `${p}.art`), "bale", `${p}.art`);
  });
}

const numericPair = tuple(number(), number());
const walkPose = tuple(numericPair, numericPair, number(), number());
const actionPose = tuple(number(), number(), number(), number(-1, 1, true));
export const validateAnimationFrames = shape({
  walkFrames: list(walkPose, 1),
  actionFrames: shape(
    fields("attack shoot chop dig reach pour craft", list(actionPose, 1)),
  ),
});

const tile = { width: SURVIVAL_TILE_SIZE, height: SURVIVAL_TILE_SIZE };
const artForms = (ink: string, min = 1, max = Number.POSITIVE_INFINITY) =>
  list((v, p) => pixels(pixelRows(v, p), ink, p, tile), min, max);

export function validateQuarryArt(value: unknown, path: string) {
  const { wall, gravel, oreRockPalette, oreColors } = record(value, path);
  const wallArt = record(wall, `${path}.wall`);
  shape(fields("d s r h l", hex))(wallArt.palette, `${path}.wall.palette`);
  artForms("dsrhl")(wallArt.forms, `${path}.wall.forms`);
  artForms("rhsd")(gravel, `${path}.gravel`);
  shape(fields("d s r h l", hex))(oreRockPalette, `${path}.oreRockPalette`);
  shape(fields("copper iron", shape(fields("m b i j", hex))))(
    oreColors,
    `${path}.oreColors`,
  );
}

export function validateRockArt(
  value: unknown,
  path: string,
  catalog: Catalog,
) {
  const art = record(value, path);
  const materials = new Set(["coal", "stone", ...(catalog.get("vein") ?? [])]);
  for (const id of materials) {
    const p = `${path}.${id}`;
    const spec = record(art[id], p);
    for (const key of ["rock", "shade", "dark", "light"])
      hex(spec[key], `${p}.${key}`);
    const oreSheet = id === "copper" || id === "iron";
    artForms(
      oreSheet ? "dsrhlmbij" : "rsdbh",
      1,
      oreSheet ? 2 : Number.POSITIVE_INFINITY,
    )(spec.forms, `${p}.forms`);
    if (spec.icon !== undefined || id !== "stone")
      pixels(pixelRows(spec.icon, `${p}.icon`), "orsdbh", `${p}.icon`);
  }
  for (const id of Object.keys(art)) idIn(materials)(id, `${path}.${id}`);
}

export function validateSurvivalSprites(value: unknown, path: string) {
  const art = record(value, path);
  const itemPatterns = record(art.itemPatterns, `${path}.itemPatterns`);
  const tints = record(art.itemTints, `${path}.itemTints`);
  const base = paletteInk(art.itemPaletteBase, `${path}.itemPaletteBase`);
  keyed(
    tints,
    `${path}.itemTints`,
    idIn(new Set(Object.keys(itemPatterns))),
    paletteInk,
  );
  for (const [id, pattern] of Object.entries(itemPatterns)) {
    const p = `${path}.itemPatterns.${id}`;
    const tint = Object.keys(record(tints[id] ?? {}, p)).join("");
    pixels(pixelRows(pattern, p), `olhs${base}${tint}`, p);
  }
  const itemId = idIn(new Set(Object.keys(itemPatterns)));
  dict(tuple(itemId, hex))(art.ecologyItemArt, `${path}.ecologyItemArt`);
  list((entry, p) => {
    tuple(string, string, paletteInk)(entry, p);
    const [, pattern, palette] = entry as [
      string,
      string,
      Record<string, string>,
    ];
    const field = pattern === "fishIcon" ? `${path}.fishIcon` : `${p}[1]`;
    const source = pattern === "fishIcon" ? art.fishIcon : pattern;
    pixels(
      pixelRows(source, field),
      `o${Object.keys(palette).join("")}`,
      field,
    );
  }, 1)(art.specialItems, `${path}.specialItems`);
  const hand = record(art.handItem, `${path}.handItem`);
  const handInk = paletteInk(hand.palette, `${path}.handItem.palette`);
  pixels(
    pixelRows(hand.pattern, `${path}.handItem.pattern`),
    `o${handInk}`,
    `${path}.handItem.pattern`,
  );

  const enemyIds = "scout moss stone frost keeper batUp batDown";
  shape(fields(enemyIds, tuple(hex, hex, hex, hex, hex)))(
    art.enemyColors,
    `${path}.enemyColors`,
  );
  shape(fields(enemyIds, (v, p) => pixels(pixelRows(v, p), "oHMDOEd", p)))(
    art.enemyPatterns,
    `${path}.enemyPatterns`,
  );
  const pixelCheck = (ink: string) => (v: unknown, p: string) =>
    pixels(pixelRows(v, p), ink, p);
  shape(fields("front back side", pixelCheck("okhmnfsegabcd")))(
    art.heroPatterns,
    `${path}.heroPatterns`,
  );
  shape(fields("cloak leather mail hurt", shape(fields("a b c d", hex))))(
    art.heroCloth,
    `${path}.heroCloth`,
  );
  shape(fields("vigor might ward wind", pixelCheck("r")))(
    art.shrineRunes,
    `${path}.shrineRunes`,
  );
  pixelCheck("r")(art.sealRune, `${path}.sealRune`);
  pixelCheck("odslh")(art.pedestalPattern, `${path}.pedestalPattern`);
  shape(fields("ink deep shade slate silver ivory", hex))(
    art.palette,
    `${path}.palette`,
  );
  shape({ hen: positive, sheep: positive })(
    art.animalFeedTime,
    `${path}.animalFeedTime`,
  );
}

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

function validateTerrainPatterns(terrain: Record<string, unknown>, path: string) {
  const noise = list(list(number(0, 255, true), 16, 16), 16, 16);
  noise(terrain.blueNoise, `${path}.blueNoise`);
  const ranks = new Set(entryList(terrain.blueNoise, `${path}.blueNoise`).flat());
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
