import type { dataFiles } from "@/core/gameData";
import {
  type ProcessRecipe,
  cyclicMachineRecipes,
} from "@/core/machineProcessing";
import {
  boolean,
  count,
  invalid,
  natural,
  number,
  oneOf,
  optional,
  positive,
  record,
  shape,
} from "@/core/schemaChecks";
import { hex, idIn, keyed } from "./checks";

export function validateSurvivalFacilities(
  value: unknown,
  path: string,
  plans: ReadonlySet<string>,
  files: typeof dataFiles,
) {
  const config = record(value, path);
  shape({ slots: count, stackSize: count, chestTypes: count })(
    config.inventory,
    `${path}.inventory`,
  );
  const automationPath = `${path}.automation`;
  shape({
    neighborhood: (v, p) => {
      if (v !== 4 && v !== 8)
        invalid(p, "expected a 4- or 8-cell neighborhood");
    },
    connector: idIn(plans),
    intervalSec: number(0.05, 2),
  })(config.automation, automationPath);
  const facilitiesPath = `${path}.facilities`;
  const definitions = record(config.facilities, facilitiesPath);
  const connector = String(record(config.automation, automationPath).connector);
  if (Object.hasOwn(definitions, connector))
    invalid(
      `${automationPath}.connector`,
      "a connection floor cannot also be a facility",
    );

  const recipes = files.survivalRecipes as unknown as Record<
    string,
    ProcessRecipe
  >;
  const recipeId = idIn(new Set(Object.keys(recipes)));
  const machineRecipes: Record<string, ProcessRecipe> = {};
  keyed(definitions, facilitiesPath, idIn(plans), (entry, field) => {
    const def = record(entry, field);
    oneOf(
      "storage",
      "water",
      "ward",
      "defense",
      "process",
    )(def.kind, `${field}.kind`);
    positive(def.hp, `${field}.hp`);
    hex(def.color, `${field}.color`);
    if (def.kind !== "storage") positive(def.radius, `${field}.radius`);
    if (def.kind === "water") positive(def.moisture, `${field}.moisture`);
    if (def.kind === "defense" || def.kind === "process") {
      positive(def.seconds, `${field}.seconds`);
      natural(def.wear, `${field}.wear`);
    }
    if (def.kind === "defense") positive(def.damage, `${field}.damage`);
    if (def.kind === "process") {
      recipeId(def.recipe, `${field}.recipe`);
      optional(boolean)(def.heated, `${field}.heated`);
      const id = String(def.recipe);
      machineRecipes[id] = recipes[id];
    }
  });
  if (cyclicMachineRecipes(machineRecipes))
    invalid(facilitiesPath, "automation production cycle");
}
