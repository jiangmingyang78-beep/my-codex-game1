import { climateForDay } from "../core/cyclePressureSystem.ts";
import { mythClaimedToday } from "../systems/myth/mythClaims.ts";
import {
  foxLanternTracks,
  mythEncounterRoll,
  settleFolkloreEncounter,
  yukiHearthRange,
  yukiKnockAt,
} from "../systems/myth/mythEncounters.ts";
import { ghostLanternLit } from "../systems/myth/mythEquipment.ts";

export function interactFolklore(deps, links, cell, at) {
  const state = deps.getState();
  const { survival, dailyClock, dayTime, weatherMods } = state;
  if (survival.generationVersion < 6) return false;
  const day = dailyClock.day;
  const { season } = climateForDay(day);
  const night = dayTime >= dailyClock.nightStart;
  const camp = deps.getSurvivalCamp();
  const range = Math.hypot(cell.x - camp.x, cell.y - camp.y);
  const evening = dayTime >= dailyClock.duskStart;
  const roll = mythEncounterRoll(survival.seed ?? 0, day, cell.x, cell.y);
  const sameCamp = links.sameTile(cell, camp);
  const trail =
    evening && mythClaimedToday(survival.myth, day, "kitsune_sunshower")
      ? foxLanternTracks(survival.seed ?? 0, day).find((track) =>
          links.sameTile(cell, track),
        )
      : undefined;
  let id;
  if (night && sameCamp && survival.fuel > 8 && roll < 0.35)
    id = "agni_flicker";
  else if (
    night &&
    weatherMods.blizzard &&
    yukiKnockAt(survival.seed ?? 0, day, cell.x, cell.y, range)
  )
    id = "yuki_knock";
  else if (trail) id = "kitsune_parade";
  else if (
    (season.id === "winter" || season.id === "monsoon") &&
    deps.isSurvivalNearWater(cell.x, cell.y) &&
    roll < 0.22
  )
    id = "samudra_pool";
  if (!id) return false;
  if (id === "kitsune_parade" && !trail.genuine && ghostLanternLit(survival)) {
    links.say("The cold flame reveals a false trail.", "cue");
    return true;
  }
  const result = settleFolkloreEncounter(survival.myth, survival.stock, id, {
    seed: survival.seed ?? 0,
    day,
    season: season.id,
    x: cell.x,
    y: cell.y,
    light: survival.fuel >= 12 && range <= yukiHearthRange,
    daring: state.keys.has("shift"),
    trueClue: trail?.genuine === true,
  });
  if (!result) return false;
  const condition = survival.survivalCondition;
  condition.temperature = Math.max(
    0,
    Math.min(100, condition.temperature + (result.warmth ?? 0)),
  );
  condition.sanity = Math.max(
    0,
    Math.min(100, condition.sanity + (result.sanity ?? 0)),
  );
  if (result.loot) deps.dropGroundItems(at, result.loot);
  links.say(result.message, "cue");
  deps.survivalHud();
  deps.writeSave();
  return true;
}
