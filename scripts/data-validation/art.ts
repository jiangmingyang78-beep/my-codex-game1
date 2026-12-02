import type { GameData } from "@/core/dataTypes";
import {
  boolean,
  count,
  fields,
  invalid,
  list,
  natural,
  nonnegative,
  number,
  oneOf,
  optional,
  positive,
  ratio,
  record,
  shape,
  string,
} from "@/core/schemaChecks";
import { SURVIVAL_TILE_SIZE } from "@/systems/survival/survivalBiomes";
import { idIn, keyed, paletteInk, pixelRows, pixels } from "./checks";

export type ReadHeroSheet = (
  file: string,
  path: string,
) => { width: number; height: number };

const animSpec = shape({
  start: natural,
  end: natural,
  frameRate: positive,
  repeat: number(-1, Number.POSITIVE_INFINITY, true),
});
const heroSpec = shape({
  file: string,
  normalFile: optional(string),
  emissiveFile: optional(string),
  emissiveTorch: optional(boolean),
  enabled: boolean,
  frameWidth: count,
  frameHeight: count,
  originX: ratio,
  originY: ratio,
  anims: shape(fields("idle walk attack dash hurt dead", animSpec)),
});

export function validateHeroSheets(
  value: unknown,
  path: string,
  data: GameData,
  readSheet: ReadHeroSheet,
) {
  keyed(value, path, idIn(data.heroes), (entry, field) => {
    heroSpec(entry, field);
    const spec = record(entry, field);
    const { width, height } = readSheet(String(spec.file), `${field}.file`);
    const frameWidth = Number(spec.frameWidth);
    const frameHeight = Number(spec.frameHeight);
    if (width % frameWidth !== 0)
      invalid(`${field}.frameWidth`, `must divide sheet width ${width}`);
    if (height % frameHeight !== 0)
      invalid(`${field}.frameHeight`, `must divide sheet height ${height}`);
    const lastFrame = (width / frameWidth) * (height / frameHeight) - 1;
    for (const key of ["normalFile", "emissiveFile"]) {
      if (spec[key] === undefined) continue;
      const layer = readSheet(String(spec[key]), `${field}.${key}`);
      if (layer.width !== width || layer.height !== height)
        invalid(
          `${field}.${key}`,
          "sheet dimensions must match the diffuse image",
        );
    }
    for (const [name, range] of Object.entries(
      record(spec.anims, `${field}.anims`),
    )) {
      const animPath = `${field}.anims.${name}`;
      const { start, end } = record(range, animPath);
      number(0, lastFrame, true)(start, `${animPath}.start`);
      number(Number(start), lastFrame, true)(end, `${animPath}.end`);
    }
  });
}

export function validateEquipmentIcons(
  value: unknown,
  path: string,
  data: GameData,
) {
  const { size, palette, patterns } = record(value, path);
  count(size, `${path}.size`);
  const ink = paletteInk(palette, `${path}.palette`);
  keyed(patterns, `${path}.patterns`, idIn(data.items), (pattern, field) => {
    const rows = pixelRows(pattern, field);
    const side = Number(size);
    pixels(rows, ink, field, { width: side, height: side, exactWidth: true });
    if (rows.length !== side) invalid(field, `expected ${side} rows`);
  });
}

export function validateSpriteArt(value: unknown, path: string) {
  const keys = new Set();
  list((entry, field) => {
    const { key, palette, pattern, anchorX, anchorY } = record(entry, field);
    string(key, `${field}.key`);
    natural(anchorX, `${field}.anchorX`);
    natural(anchorY, `${field}.anchorY`);
    if (keys.has(key)) invalid(`${field}.key`, "duplicate texture key");
    keys.add(key);
    const ink = paletteInk(palette, `${field}.palette`);
    pixels(pixelRows(pattern, `${field}.pattern`), ink, `${field}.pattern`);
  }, 1)(value, path);
  for (const required of [
    "hero",
    "spider",
    "enemy_generic",
    "loot_orb",
    "brazier",
    "campfire_base",
  ])
    if (!keys.has(required)) invalid(path, `missing texture key ${required}`);
}

export function validateTrailArt(value: unknown, path: string) {
  const { ink, edges, inner } = record(value, path);
  const palette = paletteInk(ink, `${path}.ink`);
  const size = {
    width: SURVIVAL_TILE_SIZE,
    height: SURVIVAL_TILE_SIZE,
    exactWidth: true,
  };
  const mask = (rows: unknown, field: string) => {
    list(string, 1, SURVIVAL_TILE_SIZE)(rows, field);
    pixels(rows as string[], palette, field, size);
  };
  list(mask, 1)(edges, `${path}.edges`);
  mask(inner, `${path}.inner`);
}

export function validateLandmarks(
  value: unknown,
  path: string,
  data: GameData,
) {
  const { widthTiles, heightTiles } = data.balance.world;
  shape({
    mineRouteMarkers: shape({
      originX: ratio,
      originY: ratio,
      placements: list(
        shape({
          key: oneOf("mine-route-sign", "mine-return-banner"),
          tileX: tilePosition(widthTiles),
          tileY: tilePosition(heightTiles),
        }),
        1,
      ),
    }),
    oldMillLamp: shape({
      key: string,
      ...fields("width height", count),
      ...fields("anchorX anchorY", nonnegative),
      ...fields("millOffsetTilesX offsetPixelsY", number()),
      tileY: tilePosition(heightTiles),
    }),
    winterCottage: shape({
      key: string,
      ...fields("width height", count),
      ...fields("anchorX anchorY", nonnegative),
      campfireOffsetTilesY: number(),
      occludedFlameDepthOffset: positive,
    }),
  })(value, path);
}

function tilePosition(limit: number) {
  return (value: unknown, path: string) => {
    nonnegative(value, path);
    if (Number(value) >= limit) invalid(path, "position is outside the map");
  };
}
