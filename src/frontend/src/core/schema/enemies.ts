import { baseSeeds } from "../ai/aiSchema";
import {
  type Check,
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
  record,
  shape,
  string,
  variant,
} from "../schemaChecks";
const named = { id: string, name: string };
const ids = list(string);
const drop = shape({
  itemId: string,
  count,
  probability: ratio,
  pickupId: optional(string),
  oncePerRun: optional(boolean),
});
const attackNumbers = fields(
  "triggerRangeTiles windupSec recoverySec intervalSec distanceTiles travelSec rangeTiles arcDegrees activeSec projectileSpeedPxPerSec projectileLifetimeSec triggerTiles dashDurationSec recoverSec reachTiles cooldownSec preferredTiles radiusTiles",
  optional(positive),
);
export const moveSchema = shape({
  type: oneOf("projectile", "lunge", "charge", "sweep"),
  ...attackNumbers,
  triggerRangeTiles: positive,
  windupSec: positive,
  recoverySec: positive,
  lightDamage: optional(nonnegative),
  delayedSlash: optional(boolean),
});
export const attackSchema = shape({
  ...attackNumbers,
  type: optional(
    oneOf("projectile", "lunge", "charge", "sweep", "alternating", "melee"),
  ),
  mode: optional(oneOf("projectile", "aoe")),
  lightDamage: optional(nonnegative),
  delayedSlash: optional(boolean),
  moves: optional(list(moveSchema, 1)),
  enrage: optional(shape({ hpRatioAtOrBelow: ratio, intervalSec: positive })),
});
const aiPatch: Check<Record<string, unknown>> = (value, path) => {
  record(value, path);
};
export const enemiesSchema = shape({
  enemies: list(
    shape({
      ...named,
      elementResistance: optional(
        shape({ burn: optional(ratio), chill: optional(ratio) }),
      ),
      faction: optional(oneOf("shadow", "beast", "construct", "neutral")),
      activeWindow: optional(oneOf("any", "day", "night")),
      territoryRadius: optional(positive),
      fearLightThreshold: optional(number(0, 15, true)),
      shadowFlank: optional(boolean),
      regionIds: ids,
      maxHp: positive,
      attackDamage: nonnegative,
      moveSpeedPxPerSec: nonnegative,
      attack: optional(attackSchema),
      drops: list(drop),
      scope: optional(oneOf("shared", "adventure_only")),
      seedType: optional(oneOf(...baseSeeds, "warden_phase")),
      ai: optional(aiPatch),
      aiDriver: optional(oneOf("atomic")),
      specialKey: optional(string),
      inkPolarity: optional(oneOf("white", "black")),
      knockbackSpeed: optional(nonnegative),
      phases: optional(
        list(
          shape({
            hpThreshold: ratio,
            seedType: oneOf(...baseSeeds),
            overrides: optional(
              shape({
                moveSpeedPxPerSec: optional(nonnegative),
                attackDamage: optional(nonnegative),
                attack: optional(attackSchema),
                ai: optional(aiPatch),
              }),
            ),
          }),
          1,
        ),
      ),
    }),
  ),
  encounterRewards: list(
    shape({
      encounterId: string,
      regionId: string,
      trigger: oneOf("all_members_defeated"),
      members: list(shape({ enemyId: string, count }), 1),
      drops: list(drop),
    }),
  ),
});
