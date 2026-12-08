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
const colorChannels = list(number(0, 255, true), 3, 3);

export function validateSurvivalConfig(
  value: unknown,
  path: string,
  catalog: Catalog,
  data: GameData,
  files: typeof dataFiles,
) {
  const config = record(value, path);
  const groupId = (group: string) =>
    idIn(catalog.get(group) ?? new Set<string>());
  const stock = groupId("stock");
  const techPath = `${path}.technologies`;
  const techs = record(config.technologies, techPath);
  const tech = idIn(new Set(Object.keys(techs)));
  const cost = (v: unknown, p: string) => keyed(v, p, stock, count);
  keyed(
    techs,
    techPath,
    groupId("tech"),
    shape({
      requires: optional(tech),
      cost,
      detail: string,
    }),
  );
  // A valid ID can still leave every technology in a prerequisite cycle locked.
  for (const id of Object.keys(techs)) {
    const seen = new Set([id]);
    let current = id;
    for (;;) {
      const prerequisite = record(
        techs[current],
        `${techPath}.${current}`,
      ).requires;
      if (prerequisite === undefined) break;
      if (seen.has(String(prerequisite)))
        invalid(
          `${techPath}.${current}.requires`,
          "technology prerequisite cycle",
        );
      current = String(prerequisite);
      seen.add(current);
    }
  }
  const unlockPlans = new Map(
    files.metaUnlocks
      .filter(
        (unlock) =>
          unlock.targetMode === "survival" && unlock.targetType === "plan",
      )
      .map((unlock) => [unlock.id, unlock.targetKey]),
  );
  const plansPath = `${path}.plans`;
  const plans = record(config.plans, plansPath);
  keyed(
    plans,
    plansPath,
    groupId("build"),
    shape({
      cost,
      alternative: optional(cost),
      tech: optional(tech),
      metaUnlock: optional(idIn(unlockPlans)),
    }),
  );
  for (const [id, entry] of Object.entries(plans)) {
    const field = `${plansPath}.${id}.metaUnlock`;
    const unlock = record(entry, `${plansPath}.${id}`).metaUnlock;
    if (typeof unlock === "string" && unlockPlans.get(unlock) !== id)
      invalid(field, "unlock targets a different plan");
  }
  shape({ target: positive, perSecond: positive })(
    config.wheatGrowth,
    `${path}.wheatGrowth`,
  );
  const lootPath = `${path}.enemyLoot`;
  list(
    shape({
      maxHp: optional(count),
      item: stock,
      count,
      healing: optional(count),
    }),
    1,
  )(config.enemyLoot, lootPath);
  const loot = config.enemyLoot as { maxHp?: number }[];
  let previousHp = 0;
  for (const [index, row] of loot.entries()) {
    const cap = row.maxHp ?? Number.POSITIVE_INFINITY;
    if (
      cap <= previousHp ||
      (row.maxHp === undefined) !== (index === loot.length - 1)
    ) {
      invalid(
        `${lootPath}[${index}].maxHp`,
        "expected ascending limits and an uncapped last entry",
      );
    }
    previousHp = cap;
  }
  keyed(config.basicStock, `${path}.basicStock`, stock, natural);
  keyed(
    config.provisions,
    `${path}.provisions`,
    stock,
    shape({
      health: optional(positive),
      hunger: optional(positive),
    }),
  );
  keyed(
    config.buildLightRadius,
    `${path}.buildLightRadius`,
    idIn(new Set(Object.keys(plans))),
    positive,
  );
  list(idIn(data.recipes))(config.gardenRecipeIds, `${path}.gardenRecipeIds`);
  list(shape({ name: string, color: hex, nodes: list(tech, 1) }), 1)(
    config.technologyBranches,
    `${path}.technologyBranches`,
  );
  list(tuple(groupId("creature"), tileX, tileY, count), 1)(
    config.enemySpecs,
    `${path}.enemySpecs`,
  );
  list(
    tuple(groupId("altar"), tileX, tileY, hex, string, groupId("pickup")),
    1,
  )(config.altars, `${path}.altars`);
  list(
    shape({
      id: groupId("landmark"),
      x: tileX,
      y: tileY,
      color: hex,
      notes: string,
    }),
    1,
  )(config.landmarks, `${path}.landmarks`);
  list(
    shape({
      name: string,
      ambient: colorChannels,
      sky: colorChannels,
      sx: number(),
      sy: number(),
      shade: ratio,
      glow: nonnegative,
    }),
    8,
    8,
  )(config.dayStages, `${path}.dayStages`);
  list(hex, 8, 8)(config.tileColors, `${path}.tileColors`);
  list(tuple(tileX, tileY))(config.pickupsAt, `${path}.pickupsAt`);
}
