import events from "@/data/mythEvents.json";
import { SURVIVAL_CAMP } from "../survival/survivalBiomes";
import { seededValue } from "../survival/survivalNoise";
import { type MythState, claimMythToday, mythClaimedToday } from "./mythState";

const encounters = events.filter((entry) => entry.kind === "encounter");
const byId = new Map(encounters.map((entry) => [entry.id, entry]));
export const folkloreEncounterIds = new Set(
  encounters
    .filter((entry) => entry.trigger !== "site")
    .map((entry) => entry.id),
);

type Stock = Record<string, number>;
type Context = {
  seed: number;
  day: number;
  x: number;
  y: number;
  season: string;
  light: boolean;
  daring: boolean;
  trueClue: boolean;
};
type Response = {
  message: string;
  loot?: Stock;
  warmth?: number;
  sanity?: number;
};

function reward(id: string): Stock {
  const row = byId.get(id);
  return Object.fromEntries(
    (row?.rewards ?? []).map(({ itemId, count }) => [itemId, count]),
  );
}

export function settleMythSite(
  myth: MythState,
  stock: Stock,
  template: string,
  instance: string,
  summer: boolean,
): Response | null {
  if (byId.get(template)?.trigger !== "site") return null;
  if (myth.completedEncounters?.[instance])
    return { message: "This site has already been explored." };
  if (template === "hanba_staff") {
    if (!summer || !(stock.water > 0))
      return {
        message:
          "In summer, pour water from a filled canteen over the withered staff.",
      };
    stock.water--;
  }
  myth.completedEncounters ??= {};
  myth.completedEncounters[instance] = true;
  return {
    loot: reward(template),
    message:
      template === "hanba_staff"
        ? "The water settled the heat around Hanba's staff."
        : "The stones conceal Xirang Silt.",
  };
}

export function settleFolkloreEncounter(
  myth: MythState,
  stock: Stock,
  id: string,
  c: Context,
): Response | null {
  if (!folkloreEncounterIds.has(id) || mythClaimedToday(myth, c.day, id))
    return null;
  const def = byId.get(id);
  if (!def?.seasons.includes(c.season)) return null;
  let result: Response;
  switch (id) {
    case "agni_flicker": {
      const item = stock.driedHerb > 0 ? "driedHerb" : "wheat";
      if (!(stock[item] > 0))
        return {
          message: "Offer a dried herb pouch or wheat to the blue flame.",
        };
      stock[item]--;
      result = {
        message: "Agni's flame steadied and left Homa Ghee.",
        loot: reward(id),
        sanity: 30,
      };
      break;
    }
    case "samudra_pool":
      result = c.daring
        ? {
            message:
              "The dark pool yielded Soma Dew and Ember Dust, but cost Temperature and Sanity.",
            warmth: -15,
            sanity: -10,
            loot: reward(id),
          }
        : {
            message:
              "The shallows yielded Glow Icefish and Water. At a future pool, hold Shift while interacting to dive for Soma Dew and Ember Dust at the cost of Temperature and Sanity.",
            loot: { glowIcefish: 1, water: 1 },
          };
      break;
    case "kitsune_parade":
      result = c.trueClue
        ? {
            message:
              "The true fox procession left 1 Kitsunebi Dust and 1 Washi Paper on the ground.",
            loot: reward(id),
          }
        : {
            message: "A false fox procession led you into deep snow.",
            sanity: -12,
          };
      break;
    case "yuki_knock": {
      const spendOfuda = !c.light && stock.ofuda > 0;
      if (spendOfuda) stock.ofuda--;
      result =
        c.light || spendOfuda
          ? {
              message: spendOfuda
                ? "Spent 1 Ofuda Talisman. The snow visitor left Yuki Marrow."
                : "The lit hearth protected you. The snow visitor left Yuki Marrow.",
              loot: reward(id),
            }
          : {
              message: "The snow visitor turned the dark camp bitterly cold.",
              warmth: -20,
            };
      break;
    }
    default:
      return null;
  }
  claimMythToday(myth, c.day, id);
  return result;
}

export const mythEncounterRoll = (
  seed: number,
  day: number,
  x: number,
  y: number,
) => seededValue(seed, x, y, 2170 + day);

export const yukiHearthRange = 7;
export const yukiHearthFuel = 12;

export function yukiKnockAt(
  seed: number,
  day: number,
  x: number,
  y: number,
  range: number,
) {
  return range >= 4 && range <= 9 && mythEncounterRoll(seed, day, x, y) < 0.25;
}

export function foxLanternTracks(seed: number, day: number) {
  const edge = seededValue(seed, day, 0, 2171) < 0.5 ? -1 : 1;
  const north = seededValue(seed, day, 1, 2171) < 0.5 ? -1 : 1;
  return [
    {
      x: SURVIVAL_CAMP.x + edge * 9,
      y: SURVIVAL_CAMP.y + north * 5,
      genuine: true,
    },
    {
      x: SURVIVAL_CAMP.x + edge * 6,
      y: SURVIVAL_CAMP.y - north * 7,
      genuine: false,
    },
  ];
}
