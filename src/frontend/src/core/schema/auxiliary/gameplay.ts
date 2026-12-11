import type { GameData } from "@/core/dataTypes";
import type { dataFiles } from "@/core/gameData";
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
import {
  SURVIVAL_HEIGHT,
  SURVIVAL_WIDTH,
} from "@/systems/survival/survivalBiomes";
import {
  entryList,
  hex,
  idIn,
  keyed,
  pixelRows,
  pixels,
  tuple,
} from "./checks";
import type { Catalog } from "./survival-art";

const tileX = number(0, SURVIVAL_WIDTH - 1, true);
const tileY = number(0, SURVIVAL_HEIGHT - 1, true);

export const validateElements = shape({
  ...fields("stepSec burnSec emberSec frostSec lightRadiusTiles", positive),
  ...fields("maxActiveFireTiles maxSpreadSteps maxChangedTiles", count),
  campCoreTiles: nonnegative,
  spreadChance: ratio,
});

export function validateTension(value: unknown, path: string, data: GameData) {
  const enemy = idIn(data.enemies);
  shape({
    director: (v, p) => validateDirector(v, p, data),
    calmThreshold: (v, p) => {
      ratio(v, p);
      if (v === 1) invalid(p, "must be less than 1");
    },
    gainPerSec: positive,
    daylightMultiplier: nonnegative,
    stanceMultiplier: shape(fields("normal flare dim", nonnegative)),
    build: shape({
      ...fields("firstSpawnSec slowIntervalSec fastIntervalSec", positive),
      maxScouts: count,
      fallback: list(enemy, 1),
    }),
    peak: shape({
      retrySec: positive,
      packSize: count,
      abandonTiles: positive,
      elites: list(enemy, 1),
    }),
    reliefSec: positive,
    reward: list(shape({ itemId: idIn(data.items), count }), 1),
  })(value, path);
  const { slowIntervalSec, fastIntervalSec } = record(
    record(value, path).build,
    `${path}.build`,
  );
  if (Number(fastIntervalSec) > Number(slowIntervalSec))
    invalid(`${path}.build.fastIntervalSec`, "must not exceed slowIntervalSec");
}

export function validateAdventureGear(
  value: unknown,
  path: string,
  catalog: Catalog,
) {
  const gear = record(value, path);
  const groupId = (group: string) =>
    idIn(catalog.get(group) ?? new Set<string>());
  const qualities = entryList(gear.qualities, `${path}.qualities`, 1);
  const styles = entryList(gear.chestStyles, `${path}.chestStyles`, 1);
  list(shape({ name: string, color: hex }))(qualities, `${path}.qualities`);
  list(
    shape({
      name: string,
      ...fields("wood lid edge latch light band", hex),
    }),
  )(styles, `${path}.chestStyles`);
  for (const field of ["chestClosedPattern", "chestOpenPattern"]) {
    const p = `${path}.${field}`;
    pixels(pixelRows(gear[field], p), "oblhwsxg", p);
  }
  shape(fields("weapon armor boots charm", string))(
    gear.gearSlots,
    `${path}.gearSlots`,
  );
  shape(
    fields(
      "board root watch mirror",
      list(tuple(hex, number(), number(), positive, positive), 1),
    ),
  )(gear.siteRects, `${path}.siteRects`);
  const blade = shape({
    power: positive,
    range: positive,
    color: hex,
    delay: positive,
    arc: optional(number(-1, 1)),
    ranged: optional(boolean),
  });
  keyed(gear.blades, `${path}.blades`, groupId("equipment"), blade);
  blade(record(gear.blades, `${path}.blades`).worn, `${path}.blades.worn`);
  list(
    tuple(
      groupId("chest"),
      tileX,
      tileY,
      number(0, styles.length - 1, true),
      list(groupId("equipment"), 1),
      list(tuple(number(0, qualities.length - 1, true), positive), 1),
    ),
    1,
  )(gear.treasures, `${path}.treasures`);
  const stats = new Set(["power", "health", "guard", "speed", "haste"]);
  list(
    tuple(groupId("blessing"), tileX, tileY, string, hex, (v, p) =>
      keyed(v, p, idIn(stats), number()),
    ),
    1,
  )(gear.blessings, `${path}.blessings`);
}

function validateDirector(value: unknown, path: string, data: GameData) {
  const phase = (value: unknown, path: string) => {
    shape({
      ...fields("minSec maxSec spawn", positive),
      threshold: number(0, 100),
      ...fields("respite atmosphere", ratio),
    })(value, path);
    const { minSec, maxSec } = record(value, path);
    if (Number(maxSec) < Number(minSec))
      invalid(`${path}.maxSec`, "must be at least minSec");
  };
  const mode = shape({
    stressScale: ratio,
    phases: shape(fields("build_up peak peak_fade relax", phase)),
  });
  shape({
    ...fields(
      "sampleSec smoothingSec impactMemorySec threatRadiusTiles threatBudget coldReference",
      positive,
    ),
    lowFuelRatio: number(0.01, 1),
    respiteItems: list(idIn(data.items), 1),
    weights: shape(fields("health fuel cold threat ink impact", nonnegative)),
    micro: shape({
      ...fields(
        "intervalSec minDistanceTiles edgeReachTiles minApproachTiles",
        positive,
      ),
      ...fields("coreRatio twigChance", ratio),
      maxLight: number(0, 15, true),
      angleSectors: number(4, 32, true),
    }),
    adventure: mode,
    survival: mode,
  })(value, path);
}
