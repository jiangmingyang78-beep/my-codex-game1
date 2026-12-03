import events from "@/data/mythEvents.json";
import { seededValue } from "../survival/survivalNoise";
import type { getWeatherModifiers } from "../survival/weatherSystem";
import { claimMythToday, mythClaimedToday } from "./mythClaims";
import type { MythState } from "./mythState";

const weather = events.filter((event) => event.effect !== undefined);
const byId = new Map(weather.map((row) => [row.id, row]));
type FolkloreWeather = (typeof weather)[number];
type Mods = ReturnType<typeof getWeatherModifiers>;

type FolkloreContext = {
  seed: number;
  generation: number;
  day: number;
  age: number;
  season: string;
  hazard: boolean;
  phase: string;
  baseWeather: string;
  shore: boolean;
  festival: boolean;
  sanity: number;
  auspicious: boolean;
};

function qualifies(id: string, c: FolkloreContext) {
  switch (id) {
    case "kitsune_sunshower":
      return (
        c.baseWeather === "clear" && (c.phase === "day" || c.phase === "dusk")
      );
    case "vadavagni_mist":
      return c.shore;
    case "indra_downpour":
      return c.baseWeather !== "blizzard";
    case "auspicious_snow":
      return c.phase !== "night";
    case "hyakki_mist":
      return (
        c.phase === "night" &&
        (c.festival || (c.season === "monsoon" && c.sanity < 30))
      );
    default:
      return false;
  }
}

export function currentFolklore(myth: MythState, age: number) {
  const active = myth.activeWeather;
  return active && active.endsAtAgeSec > age ? byId.get(active.id) : undefined;
}

export function selectFolkloreWeather(
  myth: MythState,
  c: FolkloreContext,
  random?: () => number,
) {
  if (
    c.generation < 6 ||
    c.hazard ||
    currentFolklore(myth, c.age) ||
    mythClaimedToday(myth, c.day, "folklore_weather")
  )
    return;
  const choice = weather.find(
    (row, i) =>
      row.seasons.includes(c.season) &&
      qualifies(row.id, c) &&
      (random?.() ?? seededValue(c.seed, c.day, i, 1951)) <
        row.effect.chance *
          (c.auspicious && row.id === "auspicious_snow" ? 2 : 1),
  );
  if (!choice) return;
  claimMythToday(myth, c.day, "folklore_weather");
  claimMythToday(myth, c.day, choice.id);
  myth.activeWeather = {
    id: choice.id,
    endsAtAgeSec: c.age + choice.effect.durationSec,
  };
  return choice;
}

const atmosphericTints = new Map(
  weather.map(({ id, effect }) => [
    id,
    effect.tint as [number, number, number],
  ]),
);

export function applyFolkloreWeather(mods: Mods, active: FolkloreWeather) {
  const { effect } = active;
  mods.name = active.name;
  if (effect.particle !== "none") {
    mods.particleKind = effect.particle === "rain" ? "rain" : "snow";
    mods.particleCount = Math.max(mods.particleCount, effect.particleCount);
  }
  mods.tintColor = atmosphericTints.get(active.id)!;
  mods.tintAlpha = Math.max(mods.tintAlpha, effect.tintAlpha);
  mods.fogAlpha = Math.max(mods.fogAlpha, effect.fog ?? 0);
  mods.snowfall = Math.max(mods.snowfall, effect.snowfall ?? 0);
  mods.moisture = Math.max(mods.moisture, effect.moisture ?? 0);
  mods.autoWater ||= effect.autoWater === true;
  mods.plantGrowthMult *= effect.growth ?? 1;
  mods.moveSpeedMult *= effect.movement ?? 1;
}
