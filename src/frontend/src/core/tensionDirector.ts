import data from "@/data/tensionDirector.json";
import { checkpointMemory } from "./checkpointMemory";
import { type DarkApproach, cueDarkApproach } from "./directorMicro";
import { EVT } from "./events";
import { makeRngStream } from "./rngStreams";
import type { GameEvent } from "./types";

export const directorRules = data.director;
const phases = ["build_up", "peak", "peak_fade", "relax"] as const;
type DirectorPhase = (typeof phases)[number];
type Mode = "adventure" | "survival";

export interface DirectorDirective {
  readonly phase: DirectorPhase;
  readonly stress: number;
  readonly spawnRateMultiplier: number;
  readonly respiteOpportunityBias: number;
  readonly atmosphereIntensity: number;
  readonly torchPulseUrgency: number;
}

export interface DirectorTelemetry {
  health: number;
  fuel: number;
  cold: number;
  threat: number;
  ink: number;
  shelter: boolean;
}

interface DirectorState {
  mode: Mode;
  pending: number;
  age: number;
  hurt: number;
  burst: number;
  rng: number;
  microCooldown: number;
  positions: Map<string, { x: number; y: number }>;
  directive: DirectorDirective;
}

const neutral: DirectorDirective = {
  phase: "build_up",
  stress: 0,
  spawnRateMultiplier: 1,
  respiteOpportunityBias: 0,
  atmosphereIntensity: 0,
  torchPulseUrgency: 0,
};

const hosts = checkpointMemory<object, DirectorState>();
const supplies: ReadonlySet<string> = new Set(directorRules.respiteItems);
const unit = (n: number) => Math.min(1, Math.max(0, n));

export function directorDirective(host: object): DirectorDirective {
  return hosts.get(host)?.directive ?? neutral;
}

export function directorSupplyBias(host: object, item: string): number {
  return supplies.has(item)
    ? directorDirective(host).respiteOpportunityBias
    : 0;
}

export function createDirector(mode: Mode, seed: number): DirectorState {
  return {
    mode,
    pending: 0,
    age: 0,
    hurt: 0,
    burst: 0,
    rng: makeRngStream(seed, "tension"),
    microCooldown: 0,
    positions: new Map(),
    directive: neutral,
  };
}

function advanceMacro(
  state: DirectorState,
  sample: DirectorTelemetry,
  sec: number,
) {
  const mode = directorRules[state.mode];
  const w = directorRules.weights;
  const deficit = 1 - unit(sample.fuel);
  const target = Math.min(
    100,
    mode.stressScale *
      (w.health * (1 - unit(sample.health)) +
        w.fuel * deficit * (sample.shelter ? 0.2 : 1) +
        w.cold * unit(sample.cold) +
        w.threat * unit(sample.threat) +
        w.ink * unit(sample.ink / 4) +
        w.impact * unit(state.hurt + state.burst)),
  );
  const previous = state.directive;
  const stress =
    previous.stress +
    (target - previous.stress) *
      (1 - Math.exp(-sec / directorRules.smoothingSec));
  state.age += sec;
  let { phase } = previous;
  const current = mode.phases[phase];
  const threshold =
    phase === "build_up"
      ? stress >= current.threshold
      : stress <= current.threshold;
  if (
    state.age + 1e-9 >= current.maxSec ||
    (state.age + 1e-9 >= current.minSec && threshold)
  ) {
    phase = phases[(phases.indexOf(phase) + 1) % phases.length];
    state.age = 0;
  }
  const { spawn, respite, atmosphere } = mode.phases[phase];
  state.directive = {
    phase,
    stress,
    spawnRateMultiplier: spawn,
    respiteOpportunityBias: respite,
    atmosphereIntensity: atmosphere * (0.65 + (0.35 * stress) / 100),
    torchPulseUrgency:
      state.mode === "adventure" && !sample.shelter
        ? unit(1 - sample.fuel / directorRules.lowFuelRatio)
        : 0,
  };
}

export function advanceDirector(
  state: DirectorState,
  sec: number,
  telemetry: () => DirectorTelemetry,
  events: GameEvent[],
  darkness?: DarkApproach,
): void {
  if (!Number.isFinite(sec) || sec <= 0) return;
  const decay = Math.exp(-sec / directorRules.impactMemorySec);
  state.hurt *= decay;
  state.burst *= decay;
  for (const event of events) {
    if (event.type === EVT.hit && event.payload.kind === "hurt")
      state.hurt = Math.min(1, state.hurt + 0.4);
    else if (event.type === "ink.cue.tri_chain" && event.payload.burst)
      state.burst = 0.8;
  }
  state.pending += sec;
  const interval = directorRules.sampleSec;
  if (state.pending + 1e-9 < interval) return;
  const elapsed = Math.floor((state.pending + 1e-9) / interval) * interval;
  state.pending = Math.max(0, state.pending - elapsed);
  advanceMacro(state, telemetry(), elapsed);
  state.microCooldown = Math.max(0, state.microCooldown - elapsed);
  if (
    !darkness ||
    state.mode !== "adventure" ||
    (state.directive.phase !== "build_up" && state.directive.phase !== "peak")
  ) {
    state.positions.clear();
    return;
  }
  cueDarkApproach(state, darkness, directorRules.micro, events);
}

/** The caller supplies simulation seconds. Browser time never enters the rule. */
export function stepDirector(
  host: object,
  mode: Mode,
  seed: number,
  sec: number,
  telemetry: () => DirectorTelemetry,
  events: GameEvent[],
  darkness?: DarkApproach,
): void {
  let state = hosts.get(host);
  if (!state) {
    state = createDirector(mode, seed);
    hosts.set(host, state);
  }
  advanceDirector(state, sec, telemetry, events, darkness);
}
