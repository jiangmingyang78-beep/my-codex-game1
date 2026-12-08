import {
  boolean,
  count,
  dict,
  fields,
  list,
  natural,
  nonnegative,
  nullable,
  number,
  oneOf,
  optional,
  positive,
  ratio,
  shape,
  string,
  variant,
} from "../schemaChecks";
const stock = dict(count);
const named = { id: string, name: string };
const owned = oneOf("owned");
const effect = variant("type", {
  restore_stat: {
    trigger: oneOf("use"),
    stat: oneOf("hunger", "hp", "light"),
    amount: number(),
    requiresBelowMax: optional(boolean),
  },
  night_light_drain_multiplier: {
    trigger: oneOf("owned", "use"),
    multiplier: nonnegative,
    durationSec: optional(positive),
    reapply: optional(oneOf("refresh_duration")),
  },
  set_combat_stat: {
    trigger: owned,
    stat: oneOf("attackDamage", "attackRangeTiles"),
    value: positive,
  },
  add_owned_stat: {
    trigger: owned,
    stat: oneOf(
      "maxHp",
      "attackDamage",
      "coldResist",
      "damageReduction",
      "moveSpeedBonus",
      "dashCooldownReductionSec",
      "immunityBonusSec",
    ),
    value: number(),
  },
  periodic_block: { trigger: owned, cooldownSec: positive },
  light_radius_multiplier: { trigger: owned, multiplier: positive },
  ignite_relay: {
    trigger: oneOf("place"),
    targetType: string,
    radiusTiles: positive,
    consumeCount: count,
  },
  quest_requirement: { trigger: owned, targetId: string, requiredCount: count },
  ignite_beacon: {
    trigger: oneOf("interact"),
    targetId: string,
    requiredCount: count,
  },
});
export const itemAndRecipeSchemas = {
  items: shape({
    items: list(
      shape({
        ...named,
        type: string,
        maxStack: count,
        effects: list(effect),
        description: string,
      }),
    ),
  }),
  recipes: shape({
    recipes: list(
      shape({
        ...named,
        starterUnlocked: optional(boolean),
        unlockOnPickup: optional(list(string, 1)),
        unlockOnCampProject: optional(list(string, 1)),
        stationId: string,
        minCampLevel: count,
        inputs: stock,
        output: variant("type", {
          item: { id: string, count },
          camp_level: { level: count },
        }),
        constraints: optional(
          shape({
            uniqueOutput: optional(boolean),
            inventoryCapSource: optional(string),
            exactCampLevel: optional(count),
          }),
        ),
      }),
    ),
  }),
};
