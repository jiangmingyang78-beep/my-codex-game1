import { liveWorld } from "../adapters/liveWorld";
import { readChemistryStatus } from "../core/chemistryStatus";
import { climateForDay } from "../core/cyclePressureSystem.ts";
import { entryImports } from "./survivalEntryImports.js";

const {
  breadcrumb,
  ElementMarks,
  createSurvivalSeedEnemy,
  hearth,
  raidForecast,
  scheduleRaid,
  deserializePlants,
  winterPhase,
  biomes,
  deserializeWeather,
  getWeatherModifiers,
  SURVIVAL_PRESETS,
  ElementGrid,
  SIZE,
  clamp,
  point,
} = entryImports;

export function createSurvivalEntryModeChange(run) {
  function paintEcologyGuide() {
    if (!run.$("ecologyGuide").open) return;
    run.$("ecologyEntries").innerHTML = biomes
      .map(
        (biome) =>
          `<dt>${biome.name}</dt><dd>${run.habitatSummary(biome)}</dd>`,
      )
      .join("");
  }
  function changeMode(next, worldId, preset = SURVIVAL_PRESETS.standard) {
    if (next !== run.mode) return;
    let saved;
    if (liveWorld) {
      const raw = liveWorld.raw;
      saved = raw ? run.hydrateLoadedSave(JSON.parse(raw)) : null;
      if (raw && !saved) throw new Error("Invalid camp");
      run.activateWorld({ id: worldId });
    } else {
      let target =
        worldId === undefined ? run.initialWorld() : run.readSave(worldId);
      if (target.status === "missing" && target.id === "classic") {
        try {
          target = run.readSave(run.randomWorldId());
        } catch {
          target = { id: target.id, status: "unreadable" };
        }
      }
      const fresh =
        target.status === "missing" ||
        (target.status === "retired" && worldId !== undefined);
      if (!fresh && target.status !== "valid") {
        run.openWorldPicker(target);
        return;
      }
      run.activateWorld(target);
      saved = target.save;
    }
    breadcrumb("Load Survival world");
    run.survivalViews.reset();
    run.resetHudState();
    run.clearNaturalHits();
    run.survival = saved?.survival ?? run.makeDefaultSurvival(preset);
    run.elementGrid = ElementGrid.fromLayers(
      run.survival.elements,
      saved?.layers ?? {},
      SIZE,
      run.survival.seed ?? 0,
    );
    run.elementMarks = new ElementMarks();
    const restored = [];
    run.elementGrid.replay(restored);
    run.presentElements(restored);
    if (run.player) Reflect.deleteProperty(run.player, "thermal");
    run.weatherState = deserializeWeather(
      run.survival.weather,
      run.survival.seed ?? 0,
    );
    const day = Math.floor(run.survival.age / run.DAY_SECONDS) + 1;
    run.weatherMods = getWeatherModifiers(
      run.weatherState,
      climateForDay(day).season.growth,
    );
    run.weatherRenderer.resetFog();
    run.fishingSplash.clear();
    run.syncDailyClock();
    run.survival.fuel = Number.isFinite(run.survival.fuel)
      ? clamp(run.survival.fuel, 0, hearth.capacity)
      : hearth.initialFuel;
    if (
      run.survival.warmUntil === undefined ||
      run.survival.warmUntil === null
    ) {
      run.survival.warmUntil = 0;
    }
    const raidFrequency =
      run.rates.clearNightWaveSize > 0 ? run.tuning.spawnFrequency : 0;
    if (
      !run.survival.raid ||
      (!run.survival.raid.day && raidFrequency > 0) ||
      (!raidFrequency && run.survival.raid.stage === "waiting")
    ) {
      run.survival.raid = scheduleRaid(
        run.survival.seed,
        run.dailyClock.day === 1 ? 0 : run.dailyClock.day,
        raidFrequency,
      );
      if (run.survival.raid.day === run.dailyClock.day) {
        const f = raidForecast(
          run.survival.seed,
          run.dailyClock,
          run.survival.age % run.DAY_SECONDS,
          run.survival.raid,
        );
        if (f.seconds < f.lead) {
          run.survival.raid = scheduleRaid(
            run.survival.seed,
            run.dailyClock.day,
            raidFrequency,
          );
        }
      }
    }
    run.plantRegistry = deserializePlants(run.survival.plants);
    run.resetTerrain(saved?.hero);
    run.start();
    Object.assign(run.player, saved?.hero ?? point(5, 16));
    run.player.hp = Math.min(run.player.hp, run.maxHealth());
    run.inkGestureMark = undefined;
    run.player.chemistryStatus = readChemistryStatus(
      saved?.hero?.chemistryStatus,
    );
    const fallen = run.player.hp <= 0;
    if (!fallen && !run.clearAt(run.player.x, run.player.y)) {
      Object.assign(run.player, point(5, 16));
    }
    for (const site of run.seededWorld?.encounters ?? []) {
      if (run.survival.encounterProgress.spent.includes(site.id)) {
        run.spawnEncounterEnemies(site, run.survival.encounterEnemies ?? {});
      }
    }
    run.seedNearbyPlants();
    run.updateWildlife();
    run.dayTime = run.survival.age % run.DAY_SECONDS;
    run.updateCampShelter(
      0,
      winterPhase(run.dailyClock, run.dayTime) === "night",
    );
    run.$("weatherLabel").textContent = run.weatherMods.name;
    run.$("weatherLabel").hidden = false;
    run.setMessage(
      saved
        ? `Loaded ${run.worldLabel(run.getActiveWorld())}.`
        : "Hold left-click to gather and right-click to till. Press T at the campfire to add fuel or build defenses.",
    );
    if (run.survival.peacefulNight && run.survival.raid.stage === "active") {
      run.cancelCampRaid();
    }
    if (run.survival.raid.stage === "active") {
      for (const savedRaider of run.survival.raiders ?? []) {
        const mob = createSurvivalSeedEnemy(
          savedRaider.id,
          savedRaider.x,
          savedRaider.y,
          run.nightSerial++,
        );
        Object.assign(mob, {
          raid: true,
          persistent: true,
          hp: savedRaider.hp,
          stakeAt: savedRaider.stakeAt,
          raidApproachReached: savedRaider.raidApproachReached,
        });
        run.enemies.push(mob);
      }
    }
    run.$("worldSeed").textContent = run.worldLabel(run.getActiveWorld());
    if (!liveWorld) {
      if (fallen) run.registerWorld();
      else run.writeSave();
    }
    run.saveTime = 0;
    run.clearSurvivalUiCache();
    for (const id of [
      "survivalPanel",
      "quickbar",
      "mapCoordinates",
      "oreFilterLabel",
      "biomeLegend",
      "mapLandmarks",
      "survivalKeys",
    ]) {
      run.$(id).hidden = false;
    }
    run.$("biomeLegend").innerHTML = biomes
      .map((b) => `<span><i style="background:${b.map}"></i>${b.name}</span>`)
      .join("");
    run.$("ecologyGuide").ontoggle = paintEcologyGuide;
    paintEcologyGuide();
    run.$("gameMode").textContent = "Survival";
    run.updateTime();
    run.renderHud();
    run.survivalHud();
    run.paintLandmarkControls();
    run.drawMini();
    // The picker can scroll the document while focusing a world control.
    if (!fallen) run.$("game").focus({ preventScroll: true });
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (fallen) run.finish(false);
  }
  return { changeMode };
}
