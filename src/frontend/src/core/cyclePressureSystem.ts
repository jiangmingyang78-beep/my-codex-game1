import config from "@/data/survival_balance.json";
import { EVT, makeEvent } from "./events";
import type { GameEvent } from "./types";

const { cycle } = config;
type Schedule = { firstDay: number; intervalDays: number };
export type HazardId = keyof typeof cycle.hazards;
type Season = (typeof cycle.seasons)[number];

const year = cycle.seasons.reduce((sum, phase) => sum + phase.days, 0);
export const scheduledWeather = new Set(
  Object.values(cycle.hazards).map((hazard) => hazard.weatherId),
);

function nextDay(day: number, { firstDay, intervalDays }: Schedule): number {
  return (
    firstDay +
    Math.max(0, Math.ceil((day - firstDay) / intervalDays)) * intervalDays
  );
}

export function nextRaidDay(day: number, frequency = 1): number {
  if (!(frequency > 0)) return 0;
  const { firstDay, intervalDays } = cycle.raid;
  return nextDay(day, {
    firstDay,
    intervalDays: Math.max(
      cycle.warningDays + 1,
      Math.round(intervalDays / frequency),
    ),
  });
}

function hazardFor(day: number): HazardId {
  const round = (day - cycle.disaster.firstDay) / cycle.disaster.intervalDays;
  return cycle.disaster.weather[
    round % cycle.disaster.weather.length
  ] as HazardId;
}

function seasonAtDay(day: number): Season {
  let offset = (day - 1) % year;
  for (const season of cycle.seasons) {
    if (offset < season.days) return season;
    offset -= season.days;
  }
  return cycle.seasons[0];
}

export function climateForDay(day: number) {
  const season = seasonAtDay(day);
  const hazard =
    nextDay(day, cycle.disaster) === day ? cycle.hazards[hazardFor(day)] : null;
  return { season, hazard, air: season.air + (hazard?.airDelta ?? 0) };
}

type Forecast = {
  day: number;
  name: string;
  preparation: string;
  cue: string;
  raid?: true;
};

export function pressureForDay(day: number, raid = nextRaidDay(day)) {
  const disasterDay = nextDay(day, cycle.disaster);
  const warnings: Forecast[] = [];
  if (raid >= day && raid - day <= cycle.warningDays) {
    warnings.push({ ...cycle.raidWarning, day: raid, raid: true });
  }
  if (disasterDay - day <= cycle.warningDays) {
    warnings.push({
      ...cycle.hazards[hazardFor(disasterDay)],
      day: disasterDay,
    });
  }
  return warnings.sort((a, b) => a.day - b.day);
}

export const pressureMessage = (forecast: Forecast, today: number): string => {
  const gap = forecast.day - today;
  const when =
    gap === 0
      ? forecast.raid
        ? "Tonight"
        : "Today"
      : gap === 1
        ? "Tomorrow"
        : `In ${gap} days`;
  return `${when} · ${forecast.name} (Day ${forecast.day}). ${forecast.preparation}`;
};

/** Warnings are crossed by game time, so a save in the middle of a day cannot reissue them. */
export function advancePressure(
  previousDay: number,
  day: number,
  events: GameEvent[],
  raid = nextRaidDay(day),
): void {
  if (previousDay === day) return;
  for (const warning of pressureForDay(day, raid)) {
    const remaining = warning.day - day;
    if (
      remaining === 0 ||
      remaining === cycle.warningDays ||
      previousDay === 0
    ) {
      events.push(
        makeEvent(
          remaining === 0 ? EVT.pressureArrived : EVT.pressureWarning,
          null,
          null,
          {
            day: warning.day,
            cue: warning.cue,
            message: pressureMessage(warning, day),
          },
        ),
      );
    }
  }
}

const privateKey = (seed: number, day: number, pulse: number) =>
  (Math.imul(seed ^ Math.imul(day, 0x9e3779b9) ^ pulse, 1664525) +
    1013904223) >>>
  0;

/** A bounded sample of nearby tiles is independent of combat and weather RNG. */
export function thunderStrikes(
  seed: number,
  day: number,
  from: number,
  to: number,
  campTile: { x: number; y: number },
  ignite: (x: number, y: number) => boolean,
): void {
  if (nextDay(day, cycle.disaster) !== day || hazardFor(day) !== "thunderstorm")
    return;
  const {
    strikeStart,
    strikeEnd,
    strikes,
    searchRadiusTiles: radius,
  } = cycle.disaster;
  for (let i = 0; i < strikes; i++) {
    const at = strikeStart + ((strikeEnd - strikeStart) * i) / strikes;
    if (!(from < at && to >= at)) continue;
    const key = privateKey(seed, day, i);
    const span = 2 * radius + 1;
    const cells = span * span;
    for (let offset = 0; offset < cells; offset++) {
      const n = (key + offset) % cells;
      const dx = (n % span) - radius;
      const dy = Math.floor(n / span) - radius;
      if (
        dx * dx + dy * dy <= radius * radius &&
        ignite(campTile.x + dx, campTile.y + dy)
      )
        break;
    }
  }
}
