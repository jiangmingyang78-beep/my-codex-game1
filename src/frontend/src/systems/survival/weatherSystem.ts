import { precipitationMoisture } from "@/core/elementAttributes";
import { loadDataFiles } from "@/core/gameData";
import { rollRun } from "@/core/rng";
import { isRecord } from "@/core/saveMigration";
import { terrainNoise } from "./survivalNoise";
const weatherData = loadDataFiles().weather;

const { defaultWeatherId, transitionDurationSec, weathers } = weatherData;
type WeatherDef = Omit<(typeof weathers)[number], "transitions"> & {
  transitions: Partial<Record<string, number>>;
};
export type WeatherState = ReturnType<typeof createWeatherState>;
const weatherById = new Map<string, WeatherDef>(
  weathers.map((def) => [def.id, def]),
);
const TAU = Math.PI * 2;
const SHELTER_BLEND_RATE = 6;
const SHELTER_WIND_MULT = 0.3;

export function blendCampShelter(
  current: number,
  inside: boolean,
  dt: number,
): number {
  return (
    current +
    (Number(inside) - current) * (1 - Math.exp(-SHELTER_BLEND_RATE * dt))
  );
}

export function shelterWindLevel(windX: number, shelter: number): number {
  return (
    Math.min(1, Math.abs(windX) / 135) * (1 - (1 - SHELTER_WIND_MULT) * shelter)
  );
}

export function coldCampApproach(
  blizzard: boolean,
  night: boolean,
  coldProtected: boolean,
): boolean {
  return blizzard || (night && !coldProtected);
}

export function getWeatherDef(id = defaultWeatherId) {
  return weatherById.get(id) ?? weatherById.get(defaultWeatherId)!;
}

type WeatherCursor = { rngState: number; namedStream?: boolean };

function nextRoll(state: WeatherCursor, rng?: () => number) {
  if (rng) return Math.max(0, Math.min(1 - Number.EPSILON, rng()));
  if (state.namedStream) return rollRun(state);
  state.rngState = (Math.imul(state.rngState, 1664525) + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

function duration(def: WeatherDef, state: WeatherCursor, rng?: () => number) {
  const [min, max] = def.durationSec;
  return min + (max - min) * nextRoll(state, rng);
}

export function createWeatherState(seed = 0, namedStream = false) {
  const state = {
    ...(namedStream && { namedStream: true }),
    weatherId: defaultWeatherId,
    previousWeatherId: defaultWeatherId,
    remainingSec: 0,
    clearUntilSec: 0,
    transitionAlpha: 1,
    gustPhase: 0,
    rngState: (seed ^ 0x8c4f5e91) >>> 0,
  };
  state.remainingSec = duration(getWeatherDef(), state);
  return state;
}

type WeatherCycle = { rain: number; scheduled: ReadonlySet<string> };
function nextWeather(
  def: WeatherDef,
  day: number,
  state: WeatherState,
  rng?: () => number,
  cycle?: WeatherCycle,
) {
  const candidates = new Map<WeatherDef, number>();
  let total = 0;
  for (const entry of weathers) {
    if (!(entry.minDay <= day) || cycle?.scheduled.has(entry.id)) continue;
    const weight =
      (def.transitions[entry.id] ?? 0) *
      (entry.particleKind === "rain" ? (cycle?.rain ?? 1) : 1);
    if (!(weight > 0)) continue;
    candidates.set(entry, weight);
    total += weight;
  }
  let roll = nextRoll(state, rng) * total;
  for (const [entry, weight] of candidates) {
    roll -= weight;
    if (roll < 0) return entry;
  }
  return getWeatherDef();
}

export function tickWeather(
  state: WeatherState,
  dt: number,
  day: number,
  rng?: () => number,
  cycle?: WeatherCycle,
) {
  if (!Number.isFinite(dt) || dt <= 0) return null;
  state.gustPhase = (state.gustPhase + dt * 0.8) % TAU;
  let event: {
    type: "weather.changed";
    weatherId: string;
    name: string;
  } | null = null;
  let remaining = dt;
  while (remaining > 0) {
    const step = Math.min(remaining, state.remainingSec);
    state.remainingSec -= step;
    state.transitionAlpha = Math.min(
      1,
      state.transitionAlpha + step / transitionDurationSec,
    );
    if (state.transitionAlpha === 1) state.previousWeatherId = state.weatherId;
    remaining -= step;
    if (state.remainingSec > 0) break;

    const def = nextWeather(
      getWeatherDef(state.weatherId),
      day,
      state,
      rng,
      cycle,
    );
    state.remainingSec = duration(def, state, rng);
    if (def.id === state.weatherId) continue;
    state.previousWeatherId = state.weatherId;
    state.weatherId = def.id;
    state.transitionAlpha = 0;
    event = { type: "weather.changed", weatherId: def.id, name: def.name };
  }
  return event;
}

export function forceCycleWeather(
  state: WeatherState,
  id: string,
  dayRemaining: number,
) {
  if (state.weatherId !== id) {
    state.previousWeatherId = state.weatherId;
    state.weatherId = id;
    state.transitionAlpha = 0;
  }
  state.remainingSec = dayRemaining;
}

interface WeatherClimate {
  fireDecay: number;
  spreadMult: number;
  snowfall: number;
  moisture: number;
  particleKind: WeatherDef["particleKind"];
}

/** Simulation needs only climate values. Presentation still owns its full snapshot. */
export function readWeatherClimate(state: WeatherState, out: WeatherClimate) {
  const current = getWeatherDef(state.weatherId);
  const previous = getWeatherDef(state.previousWeatherId);
  const alpha = state.transitionAlpha;
  const fromDecay = previous.fireDecay ?? 1;
  const fromSpread = previous.spreadMult ?? 1;
  const fromSnow = previous.snowfall ?? 0;
  const fromMoisture = precipitationMoisture(previous.id);
  out.fireDecay = fromDecay + ((current.fireDecay ?? 1) - fromDecay) * alpha;
  out.spreadMult =
    fromSpread + ((current.spreadMult ?? 1) - fromSpread) * alpha;
  out.snowfall = fromSnow + ((current.snowfall ?? 0) - fromSnow) * alpha;
  out.moisture =
    fromMoisture + (precipitationMoisture(current.id) - fromMoisture) * alpha;
  out.particleKind = (alpha < 0.5 ? previous : current).particleKind;
  return out;
}

export function getWeatherModifiers(state: WeatherState, seasonalGrowth = 1) {
  const current = getWeatherDef(state.weatherId);
  const previous =
    state.previousWeatherId === state.weatherId
      ? current
      : getWeatherDef(state.previousWeatherId);
  const alpha = state.transitionAlpha;
  const mix = (a: number, b: number) => a + (b - a) * alpha;
  const particle = alpha < 0.5 ? previous : current;
  const particleCount =
    previous.particleKind === current.particleKind
      ? mix(previous.particleCount, current.particleCount)
      : particle.particleCount * Math.abs(2 * alpha - 1);
  return {
    weatherId: current.id,
    name: current.name,
    fireDecay: mix(previous.fireDecay ?? 1, current.fireDecay ?? 1),
    spreadMult: mix(previous.spreadMult ?? 1, current.spreadMult ?? 1),
    snowfall: mix(previous.snowfall ?? 0, current.snowfall ?? 0),
    moisture: mix(
      precipitationMoisture(previous.id),
      precipitationMoisture(current.id),
    ),
    winterShift: mix(previous.winterShift, current.winterShift),
    lightRadiusMult: mix(previous.lightRadiusMult, current.lightRadiusMult),
    fireDrainMult: mix(previous.fireDrainMult, current.fireDrainMult),
    moveSpeedMult: mix(previous.moveSpeedMult, current.moveSpeedMult),
    plantGrowthMult:
      mix(previous.plantGrowthMult, current.plantGrowthMult) * seasonalGrowth,
    spawnRateMult: mix(previous.spawnRateMult, current.spawnRateMult),
    autoWater: current.autoWater,
    blizzard: previous.id === "blizzard" || current.id === "blizzard",
    particleKind: particle.particleKind,
    particleCount: Math.round(particleCount),
    windX:
      mix(previous.windX, current.windX) *
      (1 + Math.sin(state.gustPhase) * 0.18),
    fallSpeed: mix(previous.fallSpeed, current.fallSpeed),
    fogAlpha: mix(previous.fogAlpha, current.fogAlpha),
    tintColor: current.tintColor.map((channel, i) =>
      Math.round(mix(previous.tintColor[i], channel)),
    ),
    tintAlpha: mix(previous.tintAlpha, current.tintAlpha),
  };
}

export function serializeWeather(state: WeatherState) {
  return { ...state };
}

export function deserializeWeather(raw: unknown, seed = 0): WeatherState {
  const state = createWeatherState(
    seed,
    isRecord(raw) && raw.namedStream === true,
  );
  if (
    !isRecord(raw) ||
    typeof raw.weatherId !== "string" ||
    !weatherById.has(raw.weatherId)
  )
    return state;
  const def = getWeatherDef(raw.weatherId);
  const alpha =
    typeof raw.transitionAlpha === "number" &&
    Number.isFinite(raw.transitionAlpha)
      ? Math.max(0, Math.min(1, raw.transitionAlpha))
      : 1;
  return {
    ...(state.namedStream && { namedStream: true }),
    weatherId: def.id,
    clearUntilSec:
      def.id === "clear" &&
      typeof raw.clearUntilSec === "number" &&
      Number.isFinite(raw.clearUntilSec)
        ? Math.max(0, raw.clearUntilSec)
        : 0,
    previousWeatherId:
      alpha < 1 &&
      typeof raw.previousWeatherId === "string" &&
      weatherById.has(raw.previousWeatherId)
        ? raw.previousWeatherId
        : def.id,
    remainingSec:
      typeof raw.remainingSec === "number" && Number.isFinite(raw.remainingSec)
        ? Math.max(0, Math.min(def.durationSec[1], raw.remainingSec))
        : duration(def, state),
    transitionAlpha: alpha,
    gustPhase:
      typeof raw.gustPhase === "number" && Number.isFinite(raw.gustPhase)
        ? raw.gustPhase % TAU
        : 0,
    rngState:
      typeof raw.rngState === "number" && Number.isInteger(raw.rngState)
        ? raw.rngState >>> 0
        : state.rngState,
  };
}

export function fieldTorchRadius(state: { weather: WeatherState }) {
  const w = state.weather;
  const a = getWeatherDef(w.previousWeatherId).lightRadiusMult;
  return (
    a + (getWeatherDef(w.weatherId).lightRadiusMult - a) * w.transitionAlpha
  );
}

export function snowGust(seed: number, ageSec: number, windX: number): number {
  const low = terrainNoise(seed, ageSec / 3.4, 0, 801);
  const high = terrainNoise(seed, ageSec / 1.7, 0, 802);
  const bias = (low * 0.78 + high * 0.22) * 2 - 1;
  return windX + bias * (12 + Math.abs(windX) * 0.6);
}
