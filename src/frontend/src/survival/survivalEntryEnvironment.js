import { entryImports } from "./survivalEntryImports.js";

const {
  getPlantDef,
  isPlantSolidAt,
  cellKey,
  insideCamp,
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
      muted: run.muted,
    }),
    setDailyClock: (nextClock) => {
      run.dailyClock = nextClock;
    },
    setLighting: (nextLight) => {
      run.lighting = nextLight;
    },
    setMessage: (msg) => run.setMessage(msg),
    getAudio: () => ({ context: run.getContext(), mix: run.getMix() }),
    approaches: () => run.approaches(),
    inView: (x, y) => run.inView(x, y),
    inBeaconProtection: () => run.inBeaconProtection(),
    clearNightThreats: (clearAll) => run.clearNightThreats(clearAll),
    clearRaidPaths: () => run.clearRaidPaths(),
    showEncounterToast: run.showEncounterToast,
  }));

  run.survivalGrid = new LightGrid(SIZE, run.opaqueTile);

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
    fireproof(x, y) {
      return (
        !run.containsTile(x, y) ||
        insideCamp(x, y) ||
        run.featureAt({ x, y }) ||
        Boolean(run.survival.builds[cellKey(x, y)]) ||
        run.terrainTile(x, y) === 5
      );
    },
    flammable(x, y) {
      if (!run.containsTile(x, y)) return false;
      const plant = run.cultivatedAt(x, y);
      if (plant) {
        return (
          !plant.stump &&
          plant.wateredSec <= 0 &&
          getPlantDef(plant.plantId)?.flammable === true
        );
      }
      const tile = run.terrainTile(x, y);
      const id =
        tile === 0
          ? "frost_pine"
          : run.wildPlantAt(x, y) === "berry"
            ? "snow_berry_bush"
            : null;
      return id !== null && getPlantDef(id)?.flammable === true;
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
