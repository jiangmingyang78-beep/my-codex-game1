import {
  snowAttributes,
  survivalTileAttributes,
  vegetationAttributes,
} from "../core/elementAttributes.ts";
import { entryImports } from "./survivalEntryImports.js";

const {
  getPlantDef,
  isPlantSolidAt,
  cellKey,
  solidTerrain,
  LightGrid,
  WorldContext,
  SIZE,
  createTimeAndWeather,
} = entryImports;

export function wireSurvivalEnvironment(run) {
  ({
    DAY_SECONDS: run.DAY_SECONDS,
    syncDailyClock: run.syncDailyClock,
    lightAt: run.lightAt,
    updateTime: run.updateTime,
    paintNightForecast: run.paintNightForecast,
    drawRaidMarker: run.drawRaidMarker,
    announceWinter: run.announceWinter,
    beginWinterDay: run.beginWinterDay,
  } = createTimeAndWeather({
    $: run.$,
    ctx: run.ctx,
    rates: run.rates,
    tuning: run.tuning,
    getState: () => ({
      survival: run.survival,
      enemies: run.enemies,
      weatherMods: run.weatherMods,
      dailyClock: run.dailyClock,
      dayTime: run.dayTime,
    }),
    setDailyClock: (nextClock) => {
      run.dailyClock = nextClock;
    },
    setLighting: (nextLight) => {
      run.lighting = nextLight;
    },
    setMessage: (msg) => run.setMessage(msg),
    playFeedback: run.playFeedback,
    approaches: () => run.approaches(),
    inView: (x, y) => run.inView(x, y),
    inBeaconProtection: () => run.inBeaconProtection(),
    clearNightThreats: (clearAll) => run.clearNightThreats(clearAll),
    clearRaidPaths: () => run.clearRaidPaths(),
    refreshFacilityCoverage: () => {
      run.facilityCoverageRevision = (run.facilityCoverageRevision ?? 0) + 1;
    },
    showEncounterToast: run.showEncounterToast,
  }));

  run.survivalGrid = new LightGrid(SIZE, run.opaqueTile, "player");

  run.navigation = new WorldContext({
    tileSize: SIZE,
    opaque: run.opaqueTile,
    light: run.survivalGrid,
    get terrain() {
      return run.elementTerrain;
    },
    get elements() {
      return run.elementGrid;
    },
    get tuning() {
      return run.tuning;
    },
    solid: (x, y) =>
      !run.containsTile(x, y) ||
      solidTerrain(run.terrainTile(x, y)) ||
      run.buildingBlocks(x, y) ||
      isPlantSolidAt(run.plantRegistry, x, y),
  });

  run.elementTerrain = {
    attributes(x, y) {
      if (!run.containsTile(x, y)) return survivalTileAttributes(6);
      const tile = survivalTileAttributes(run.terrainTile(x, y));
      const base =
        tile.moisture < 1 && run.elementTerrain.snowy(x, y)
          ? { ...snowAttributes, flammability: tile.flammability }
          : tile;
      const plant = run.cultivatedAt(x, y);
      if (plant) {
        return {
          ...base,
          moisture: plant.wateredSec > 0 ? 1 : base.moisture,
          flammability:
            !plant.stump && getPlantDef(plant.plantId)?.flammable
              ? vegetationAttributes.flammability
              : 0,
        };
      }
      const plot = run.survival.plots[cellKey(x, y)];
      if (plot?.crop) {
        return {
          ...base,
          flammability: vegetationAttributes.flammability,
          moisture: plot.water > 0 ? 1 : base.moisture,
        };
      }
      return run.wildPlantAt(x, y) === "berry"
        ? { ...base, flammability: vegetationAttributes.flammability }
        : base;
    },
    flowHeight(x, y) {
      if (!run.containsTile(x, y) || run.buildingBlocks(x, y)) return -1;
      const tile = run.terrainTile(x, y);
      if (tile === 5) return 1;
      if (solidTerrain(tile) || isPlantSolidAt(run.plantRegistry, x, y))
        return -1;
      const material = run.seededWorld?.getTileMeta(x, y).material;
      return material === "mud" ? 0 : tile === 4 ? 2 : 1;
    },
    waterSource(x, y) {
      return run.containsTile(x, y) && run.terrainTile(x, y) === 5;
    },
    fireproof(x, y) {
      return (
        !run.containsTile(x, y) ||
        run.featureAt({ x, y }) ||
        Boolean(run.survival.builds[cellKey(x, y)]) ||
        run.terrainTile(x, y) === 5
      );
    },
    flammable(x, y) {
      const attributes = run.elementTerrain.attributes(x, y);
      return attributes.flammability > 0 && attributes.moisture < 1;
    },
    snowy(x, y) {
      return (
        run.containsTile(x, y) &&
        (run.seededWorld
          ? run.seededWorld.getTileMeta(x, y).snowDepth > 0
          : run.terrainTile(x, y) === 4)
      );
    },
  };
}
