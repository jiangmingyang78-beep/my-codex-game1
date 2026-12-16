import { climateForDay } from "../core/cyclePressureSystem.ts";
import balance from "../data/survival_balance.json";
import {
  construct,
  domains,
  journal,
  petition,
  syncSigns,
} from "../systems/omens/almanac.js";
import { compass, gap, surveySites } from "../systems/omens/field.js";
import {
  measure,
  readTrail,
  relic,
  verify,
} from "../systems/omens/investigation.js";
import {
  commission,
  observe,
  windAction,
  windPeriod,
} from "../systems/omens/observations.js";
import { isPlantSolidAt } from "../systems/survival/plantSystem.ts";
import {
  STARTER_BERRIES,
  survivalCellKey,
} from "../systems/survival/survivalBiomes.ts";
import { SIZE } from "./config.js";
import {
  installSurveyInspector,
  observationEnvironment,
} from "./omenEnvironment.js";
import { createOmenPanel } from "./omenPanel.js";
import { drawOmenField } from "./omenPixels.js";

const yearLength = balance.cycle.seasons.reduce((sum, s) => sum + s.days, 0);
export function installOmenSurvey(run) {
  const ui = { domain: domains[0], compass: false, pos: { x: 0, y: 0 } };
  let alignmentKey = "";
  let world = null;
  let lastKey = "";
  let previewKey = "";
  let preview;
  let lastDayKey = "";
  let lastCmd = "";
  let lastAction = 0;
  const pos = () => ({
    x: Math.floor(run.player.x / SIZE),
    y: Math.floor(run.player.y / SIZE),
  });
  const walk = (x, y) =>
    run.containsTile(x, y) && run.clearAt(x * SIZE + 8, y * SIZE + 8, 4);
  const buildAt = (x, y) => run.survival.builds[survivalCellKey(x, y)];
  const terrain = (x, y) =>
    isPlantSolidAt(run.plantRegistry, x, y) ? 0 : run.terrainTile(x, y);
  function lens(d, p) {
    const key = [run.obstacleVersion, d, p.x, p.y].join(",");
    if (key !== previewKey) {
      previewKey = key;
      preview = {
        ...compass(d, p, terrain, (x, y) =>
          ["wall", "coop", "barn"].includes(buildAt(x, y)),
        ),
        origin: { ...p },
      };
    }
    return preview;
  }
  function timing() {
    const fraction = run.dayTime / run.dailyClock.nightStart;
    return {
      fraction,
      night: fraction >= 1,
      window: Math.min(2, Math.floor(fraction * 3)),
    };
  }
  function sync() {
    const s = run.survival;
    const j = journal(s);
    const day = Math.floor(s.age / run.DAY_SECONDS) + 1;
    if (world !== s) {
      world = s;
      alignmentKey = "";
      lastKey = "";
      lastDayKey = "";
      previewKey = "";
      ui.compass = false;
      lastCmd = "";
    }
    const key = `${day}:${run.weatherState.weatherId}`;
    if (lastKey !== key) {
      lastKey = key;
      const oldFestival = j.festival;
      syncSigns(
        s,
        day,
        1 + ((day - 1) % yearLength),
        run.weatherState.weatherId,
      );
      if (j.festival && !oldFestival && Object.keys(j.facilities).length)
        run.setMessage("Four signs together at the hearth.");
    }
    const siteKey = `${day}:${!j.sites?.length ? run.obstacleVersion : "ready"}`;
    if (lastDayKey !== siteKey) {
      lastDayKey = siteKey;
      if (!j.sites?.length)
        j.sites = surveySites(s.seed, run.camp, run.terrainTile, walk);
      const trail = j.wind?.phase === 3 ? j.wind.route : null;
      windPeriod(s, day, yearLength);
      if (trail && j.wind?.phase !== 3) j.exitTrail = trail;
    }
    if (
      j.exitTrail &&
      !j.exitTrail.some(
        (tile) =>
          Math.abs(run.player.x / SIZE - tile.x - 0.5) < 0.75 &&
          Math.abs(run.player.y / SIZE - tile.y - 0.5) < 0.75,
      )
    )
      j.exitTrail = null;
    const align = `${run.obstacleVersion}:${Object.entries(j.facilities)
      .map(([d, f]) => [d, f.x, f.y, f.level].join("/"))
      .join(",")}`;
    if (alignmentKey !== align) {
      alignmentKey = align;
      for (const [d, f] of Object.entries(j.facilities))
        f.aligned = lens(d, f).good;
    }
    return j;
  }
  function context() {
    const j = run.survival.omens;
    const p = pos();
    const d = ui.domain;
    const time = timing();
    const f = j.facilities[d];
    const season = climateForDay(j.day).season.id;
    return {
      j,
      p,
      time: {
        ...time,
        weather: run.weatherState.weatherId,
        forecast:
          climateForDay(j.day + 1).hazard?.name ?? "no scheduled severe front",
        season,
        year: 1 + Math.floor((j.day - 1) / yearLength),
        hour: run.$("dayClock").textContent,
      },
      preview: lens(d, ui.compass ? p : (f ?? p)),
    };
  }
  const environment = observationEnvironment(run, terrain);
  function command(cmd) {
    const s = run.survival;
    sync();
    const { j, p, time } = context();
    const d = ui.domain;
    const f = j.facilities[d];
    const occupied = Boolean(
      buildAt(p.x, p.y) ||
        s.plots[survivalCellKey(p.x, p.y)] ||
        gap(p, run.camp) < 1 ||
        gap(p, run.commissionBoard) < 1 ||
        gap(p, run.well) < 1,
    );
    const feature =
      STARTER_BERRIES.some((q) => gap(p, q) === 0) ||
      run.iceFishingSpotAt(p) ||
      run.cultivatedAt(p.x, p.y) ||
      run.seededWorld?.encounters.some((site) =>
        site.props.some((q) => gap(p, q) === 0),
      );
    const place =
      walk(p.x, p.y) &&
      !occupied &&
      !feature &&
      !(j.display && gap(p, j.display) === 0);
    const key = [cmd, d, p.x, p.y, j.day].join("/");
    if (lastCmd === key && performance.now() - lastAction < 650)
      return "Previous action already handled.";
    lastAction = performance.now();
    lastCmd = key;
    let result;
    switch (cmd) {
      case "compass":
        ui.compass = !ui.compass;
        return ui.compass
          ? "Return to the map. Squares mark useful cells; crosses mark obstructions."
          : "Compass folded.";
      case "build":
        result = construct(s, d, p, f ? true : place, run.camp);
        break;
      case "move":
        if (
          !f ||
          !place ||
          gap(p, run.camp) > 12 ||
          Object.values(j.facilities).some((q) => q !== f && gap(p, q) < 1)
        )
          return "Choose a free camp tile.";
        Object.assign(f, p);
        result = `Stand relocated. ${lens(d, p).reason}`;
        break;
      case "read":
        result = readTrail(s, d, p);
        break;
      case "sample":
        result = measure(s, d, p, time);
        break;
      case "align1":
      case "align2":
      case "align3": {
        const site =
          j.sites.find((q) => !j.discoveries.includes(q.id)) ?? j.sites.at(-1);
        const t = j.field[site?.id]?.tracks.Starlight;
        if (!t || !time.night || Math.min(gap(p, site), gap(p, site.decoy)) > 3)
          return "Align the ring beside a reflection after dark.";
        t.aligned = Number(cmd.slice(-1));
        result = `Ring set to ${t.aligned} points.`;
        break;
      }
      case "verify":
        result = verify(s, d, p, time);
        break;
      case "wind":
      case "shelter":
      case "seeds":
        result = windAction(s, cmd, p);
        break;
      case "board": {
        const { fishing, fishingSpot } = run.getFishingState();
        result = commission(
          s,
          p,
          run.commissionBoard,
          time,
          fishingSpot,
          fishing.phase,
        );
        break;
      }
      case "observe": {
        result = observe(s, p, environment(p, time));
        break;
      }
      case "display":
        if (
          (!place && (!j.display || gap(p, j.display) !== 0)) ||
          Object.values(j.facilities).some((q) => gap(p, q) === 0)
        )
          return "Use a free hearth-side tile for the exhibit.";
        result = relic(s, cmd, p, run.camp);
        break;
      case "gather":
      case "rub":
      case "cast":
      case "inspect":
        result = relic(s, cmd, p, run.camp);
        break;
      default:
        result = petition(s, d, cmd, p);
    }
    run.survivalHud();
    run.sound("stone");
    if (!run.writeSave()) result += " · Save pending; retry with Save.";
    return result;
  }
  installSurveyInspector(run, pos, walk);
  createOmenPanel(run, ui, context, command);
  function draw() {
    if (
      !run.survival?.omens ||
      !run.player ||
      !["play", "paused"].includes(run.phase)
    )
      return;
    ui.pos = pos();
    const t = {
      ...timing(),
      season: climateForDay(run.survival.omens.day).season.id,
      weather: run.weatherState.weatherId,
    };
    drawOmenField(
      run,
      ui,
      environment(ui.pos, t),
      ui.compass ? lens(ui.domain, ui.pos) : null,
    );
  }
  return { draw, sync };
}
