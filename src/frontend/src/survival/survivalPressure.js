import {
  advancePressure,
  climateForDay,
  pressureForDay,
  pressureMessage,
  thunderStrikes,
} from "../core/cyclePressureSystem.ts";
import { wetSurfaceAttributes } from "../core/elementAttributes.ts";
import { EVT } from "../core/events.ts";
import {
  advanceSurvivalCondition,
  restoreBodyWarmth,
  restoreFoodSanity,
  shelteredByHeat,
} from "../core/survivalCouplingSystem.ts";
import {
  effectiveAir,
  hasNearbyElite,
  heatAt,
  isPitchDark,
  thermalFalloff,
} from "../core/survivalExposure.ts";
import balance from "../data/survival_balance.json";
import { currentFolklore } from "../systems/myth/folkloreWeather.ts";
import {
  altarAuraAt,
  altarRules,
  stepwellClimate,
  toriiWardAt,
} from "../systems/myth/mythAutomation.ts";
import {
  carriesMythItem,
  diyaLit,
  gearEffect,
} from "../systems/myth/mythEquipment.ts";
import { snowShelterAt } from "../systems/myth/ritualFacilities.ts";
import {
  hasSacredInfluence,
  sacredTree,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees.ts";
import { canProcess, facilities } from "../systems/survival/facilities.ts";
import {
  insideSurvivalCamp,
  survivalCellCoordinates,
} from "../systems/survival/survivalBiomes.ts";
import { SIZE, point } from "./config.js";
import { advanceEcologyDirector } from "./ecologyDirector.js";

const furnaceSources = new Map();
function buildingHeat(run, player) {
  let heat = heatAt(player, run.survivalHeatSources());
  const { facilityStates, builds } = run.survival;
  for (const cell in facilityStates) {
    const state = facilityStates[cell];
    const def = facilities[builds[cell]];
    if (def?.kind !== "process" || !def.heated) continue;
    if (!canProcess(state, def.recipe, run.recipes[def.recipe])) continue;
    let source = furnaceSources.get(cell);
    if (!source) {
      source = {
        ...point(...survivalCellCoordinates(cell)),
        radius: balance.thermal.furnaceRadiusTiles * SIZE,
        strength: balance.thermal.furnaceStrength,
      };
      if (furnaceSources.size < 256) furnaceSources.set(cell, source);
    }
    heat = Math.max(heat, thermalFalloff(player, source));
  }
  return heat;
}
import { respondToVatFires } from "./ritualFacilityRuntime.js";

const fusang = sacredTree("fusang_sapling").effect;
const parijata = sacredTree("parijata_tree").effect;
const shinboku = sacredTree("shinboku_cedar").effect;
const cloak = gearEffect("firewash_cloak");
const sandals = gearEffect("yubu_sandals");
const mala = gearEffect("rudraksha_mala");
const diya = gearEffect("agni_diya");

export function applyFoodCondition(survival, id, player, hot) {
  const state = survival.survivalCondition;
  if (!state) return 0;
  const events = [];
  const gain = restoreFoodSanity(state, id, player, events);
  if (hot && survival.cozyMode) restoreBodyWarmth(state, survival.temperature);
  return gain;
}

export function advanceSurvivalPressure(
  run,
  dt,
  before,
  night,
  position = run.player,
  sleeping = false,
) {
  const { survival, weatherMods } = run;
  const age = sleeping ? before + dt : survival.age;
  const day = Math.floor(age / run.DAY_SECONDS) + 1;
  const dawn = (day - 1) * run.DAY_SECONDS;
  const x = Math.floor(position.x / SIZE);
  const y = Math.floor(position.y / SIZE);
  const events = [];
  const nextRaid = survival.peacefulNight ? 0 : survival.raid.day;
  const trees = trackedSacredTrees(run.plantRegistry, survival.age);
  if (!sleeping)
    advancePressure(
      before <= 0 ? 0 : Math.floor(before / run.DAY_SECONDS) + 1,
      day,
      events,
      nextRaid,
    );
  thunderStrikes(
    survival.seed,
    day,
    (before - dawn) / run.DAY_SECONDS,
    (age - dawn) / run.DAY_SECONDS,
    run.survivalCamp,
    (tx, ty) =>
      insideSurvivalCamp(tx, ty) &&
      !hasSacredInfluence(trees, tx, ty, "shelterRadius") &&
      run.elementTerrain.flammable(tx, ty) &&
      run.navigation.ignite(tx, ty, events),
  );
  if (events.some((event) => event.type === "element.changed"))
    respondToVatFires(run, events);

  const tile = run.terrainTile(x, y);
  const puddled =
    weatherMods.autoWater &&
    run.seededWorld?.getTileMeta(x, y).material === "mud";
  const submerged =
    puddled || tile === 5 || run.elementGrid.surfaceAt(x, y, false) === "water";
  const ground = submerged
    ? wetSurfaceAttributes
    : run.elementTerrain.attributes(x, y);
  const warm = !night && hasSacredInfluence(trees, x, y, "warmthRadius");
  const ward = hasSacredInfluence(trees, x, y, "wardRadius", "shinboku_cedar");
  const canopy = hasSacredInfluence(trees, x, y, "shelterRadius");
  const shelter = snowShelterAt(survival.myth, x, y, age);
  const wearingCloak = carriesMythItem(survival.stock, "firewash_cloak");
  const wearingSandals = carriesMythItem(survival.stock, "yubu_sandals");
  const wearingMala = carriesMythItem(survival.stock, "rudraksha_mala");
  const climate = climateForDay(day);
  const folklore = climate.hazard
    ? undefined
    : currentFolklore(survival.myth, age);
  const bx = position.x / SIZE - 0.5;
  const by = position.y / SIZE - 0.5;
  const altar = altarAuraAt(survival.myth, survival.facilityStates, bx, by);
  const stepwell = stepwellClimate(
    survival.myth,
    bx,
    by,
    climate.season.id,
    survival.stock,
  );
  const protectedFromMist =
    folklore?.id === "hyakki_mist" && toriiWardAt(survival.myth, bx, by, day);
  const heat = Math.max(
    buildingHeat(run, position),
    shelter.heat,
    warm ? fusang.heat : 0,
    altar ? altarRules.heat : 0,
  );
  const light = night
    ? run.syncSurvivalLight().getLightLevel(position.x, position.y, true)
    : null;
  advanceSurvivalCondition(
    survival.survivalCondition,
    {
      air: effectiveAir(
        climate.air -
          (stepwell?.cooling ?? 0) +
          (ward ? shinboku.airBonus : 0) +
          (wearingCloak ? cloak.airBonus : 0),
        ground.temperature,
        night,
        weatherMods.snowfall,
      ),
      groundMoisture: run.elementGrid.moistureAt(x, y, ground.moisture),
      rain: weatherMods.particleKind === "rain" ? weatherMods.moisture : 0,
      hunger: survival.hunger,
      submerged,
      heat,
      dark: Boolean(
        light && heat <= 0 && isPitchDark(night, light.sky, light.block),
      ),
      elite:
        !sleeping &&
        hasNearbyElite(
          position,
          run.enemies,
          SIZE,
          (enemy) => (enemy.baseMax ?? enemy.max) > balance.sanity.eliteHp,
        ),
      protected: survival.warmUntil > age || shelter.sheltered,
      shelter:
        sleeping ||
        shelter.sheltered ||
        canopy ||
        (shelteredByHeat(heat) && run.campProjectDone("windHearth")),
      sanityRecovery:
        (altar ? altarRules.sanityRecovery : 0) +
        (night && hasSacredInfluence(trees, x, y, "sanityRadius")
          ? parijata.sanityRecovery
          : 0),
      sanityStrainMultiplier:
        (ward ? shinboku.sanityStrainMultiplier : 1) *
        (protectedFromMist ? 1 : (folklore?.effect.sanityDrain ?? 1)) *
        (wearingMala ? mala.drainMultiplier : 1),
      sanityRecoveryMultiplier:
        wearingMala && (canopy || heat > 0) ? mala.recoveryMultiplier : 1,
      wetGainMultiplier: wearingCloak ? cloak.wetnessMultiplier : 1,
      dryingMultiplier: wearingSandals ? sandals.dryingMultiplier : 1,
      extraDrying: diyaLit(survival) ? diya.dryingBonus : 0,
      coldChargeRate: stepwell?.chargePerSec,
      daylightRain: folklore?.id === "kitsune_sunshower",
      shelteredFromCold: folklore?.id === "vadavagni_mist",
    },
    survival.stock,
    dt,
    position,
    events,
  );
  if (!sleeping) advanceEcologyDirector(run, dt, heat);
  if (!events.length) return;
  run.presentElements(events);
  if (sleeping) return;
  for (const event of events) {
    if (
      event.type === EVT.pressureWarning ||
      event.type === EVT.pressureArrived
    )
      run.announceWinter(event.payload.message, event.payload.cue);
    else if (event.type === EVT.survivalStress && event.payload.cue)
      run.sound(event.payload.cue);
  }
}

export function survivalPressureHud(survival, day) {
  return {
    text: pressureForDay(day, survival.peacefulNight ? 0 : survival.raid.day)
      .map((forecast) => pressureMessage(forecast, day))
      .join(" "),
    season: climateForDay(day).season.name,
  };
}
