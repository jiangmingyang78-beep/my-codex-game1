import { climateForDay } from "../core/cyclePressureSystem.ts";
import {
  refillTaipingVat,
  shelterShouldThaw,
  suppressTaipingFire,
} from "../systems/myth/ritualFacilities.ts";
import { survivalCellKey } from "../systems/survival/survivalBiomes.ts";
import { SIZE, point } from "./config.js";

export function respondToVatFires(run, events) {
  const sites = run.survival.myth.facilitiesByTile;
  if (!sites) return;
  for (const key in sites) {
    const state = sites[key];
    if (state.id !== "taiping_vat") continue;
    const [x, y] = key.split(",").map(Number);
    if (suppressTaipingFire(state, x, y, run.elementGrid, events)) {
      run.say(
        `Taiping Vat doused the fire. Water remaining: ${state.water}.`,
        "frost",
      );
      run.writeSave();
    }
  }
}

export function tickRitualFacilities(run, before, day, newSecond) {
  const { survival, weatherMods } = run;
  const sites = survival.myth.facilitiesByTile;
  if (!sites || !newSecond) return;
  const { season } = climateForDay(day);
  let changed = false;
  for (const key in sites) {
    const state = sites[key];
    const [x, y] = key.split(",").map(Number);
    if (state.id === "taiping_vat") {
      const nearWell =
        run.campProjectDone("wellhead") &&
        Math.hypot(x - run.well.x, y - run.well.y) <= 4;
      if (nearWell || weatherMods.particleKind === "rain") {
        changed = refillTaipingVat(state, before, survival.age) || changed;
      }
    } else if (
      state.id === "kamakura_dome" &&
      shelterShouldThaw(season.id, weatherMods.blizzard)
    ) {
      const id = survivalCellKey(x, y);
      const events = [];
      Reflect.deleteProperty(sites, key);
      Reflect.deleteProperty(survival.builds, id);
      run.obstacleVersion++;
      run.elementGrid.terrainChanged(x, y);
      run.elementGrid.meltGround(x, y, events);
      run.presentElements(events);
      run.dropGroundItems(point(x, y), { coal: 1 });
      run.clearVisibleCells();
      run.invalidateMiniLayer();
      run.say("The Kamakura melted and left a piece of coal.", "frost");
      changed = true;
    }
  }
  if (changed) run.writeSave();
}

export function ritualLightSources(survival, sources) {
  const sites = survival.myth.facilitiesByTile;
  if (!sites) return;
  for (const key in sites) {
    const state = sites[key];
    if (state.id !== "kamakura_dome" || state.embersUntilAgeSec <= survival.age)
      continue;
    const [x, y] = key.split(",").map(Number);
    sources.push({
      id: `shelter:${key}`,
      x: (x + 0.5) * SIZE,
      y: (y + 0.5) * SIZE,
      radius: 32,
      color: [255, 174, 90],
    });
  }
}
