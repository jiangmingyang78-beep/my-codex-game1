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
import { enemiesSchema } from "./enemies";
import { itemAndRecipeSchemas } from "./itemsAndRecipes";
const ids = list(string);
const stock = dict(count);
const named = { id: string, name: string };
const rule = variant("type", {
  slippery_ice: { drag: nonnegative },
  dense_fog_bog: {
    bogSpeedMult: nonnegative,
    fogLightDrainMult: positive,
    safeTile: oneOf("path", "floor"),
  },
  periodic_gale: {
    intervalSec: positive,
    durationSec: positive,
    lightRadiusMult: positive,
    pushSpeedPxPerSec: nonnegative,
    pushDirX: number(),
    pushDirY: number(),
  },
  low_pressure_storm: { lightDrainMult: positive, coldScale: nonnegative },
  explosive_barrels: { blastRadiusTiles: positive, blastDamage: nonnegative },
  mirror_darkroom: { requiredLamps: count },
});
const spawn = shape({ spawnId: string, enemyId: string });
const ending = shape({ title: string, epilogue: string });
export const adventureSchemas = {
  difficultyContracts: shape({
    contracts: list(
      shape({
        ...named,
        desc: string,
        heat: count,
        rewardBonus: ratio,
        effects: shape({
          fuelDrainMultiplier: optional(number(1)),
          extinguishedDamageIntervalSec: optional(positive),
          enemyWindupMultiplier: optional(number(Number.MIN_VALUE, 1)),
          iceOnDeath: optional(boolean),
          campHealingMultiplier: optional(ratio),
          fuelLossOnHit: optional(nonnegative),
          hungerDrainMultiplier: optional(number(1)),
        }),
      }),
      5,
      6,
    ),
  }),
  ...itemAndRecipeSchemas,
  enemies: enemiesSchema,
  regions: shape({
    regions: list(
      shape({
        ...named,
        act: optional(count),
        kind: optional(oneOf("main", "side")),
        environmentRule: optional(rule),
        storyProps: optional(
          list(
            shape({
              id: string,
              tileX: natural,
              tileY: natural,
              spriteKey: string,
              toast: string,
              heroToasts: optional(dict(string)),
              unlockNoteId: optional(string),
              rewardItem: optional(
                shape({ itemId: string, count, pickupId: string }),
              ),
            }),
          ),
        ),
        entry: shape({
          gateId: nullable(string),
          minCampLevel: count,
          requiredPickupIds: ids,
        }),
        encounterId: nullable(string),
        relaySocketId: nullable(string),
        minimumStartingSupply: dict(natural),
        residentSpawns: list(spawn),
        nightSpawns: list(spawn),
        bossTrigger: optional(
          shape(fields("objectId spawnId lightZoneId", string)),
        ),
      }),
    ),
    worldObjects: shape({
      ...fields("heroSpawnId mainCampfireId finalBeaconId", string),
      renewableWoodNodeIds: ids,
    }),
    dawnRenewal: shape({ renewableItemIds: ids }),
  }),
  heroes: shape({
    defaultHeroId: string,
    heroes: list(
      shape({
        ...named,
        ...fields("epithet roleTag bio quote traitName traitDesc", string),
        traits: shape({
          ...fields("maxHpDelta attackDamageDelta", optional(number())),
          ...fields(
            "moveSpeedMult lightRadiusMult lightDrainMult immunityBonusSec inFireRegenMult healBonus",
            optional(nonnegative),
          ),
        }),
        startingInventory: stock,
        unlock: variant("type", {
          default: {},
          boss_defeated: { enemyId: string },
          consumables_crafted: { count },
          kills: { count },
          camp_notes: { count },
        }),
        palette: shape(fields("o f s e p b d", string)),
      }),
    ),
  }),
  lore: shape({
    worldTagline: string,
    regionToasts: dict(string),
    campNotes: dict(shape({ title: string, body: string })),
    bottleNotes: list(shape({ title: string, body: string }), 1),
    endings: shape({ won: ending, dead: ending, storm_lost: ending }),
  }),
};
