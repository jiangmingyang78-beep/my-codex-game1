import type { BOSS_PHASES } from "@/core/combatConstants";

/** @public Constants retained at the original combat module path. */
export { BOSS_PHASES } from "@/core/combatConstants";

type BossPhase = (typeof BOSS_PHASES)[number];
export const BOSS_TIMING = {
  probeSec: 0.55,
  staggerSec: 3,
  damageMultiplier: 1.6,
  parrySec: 0.25,
  perfectSec: 0.12,
  delayProgress: 0.7,
  delaySec: 0.25,
} as const;

export interface BossFsm {
  phase: BossPhase;
  tier: 1 | 2;
  remainingSec: number;
  durationSec: number;
  cycle: number;
  segment: number;
  striking: boolean;
  parryMask: number;
  profile: number;
}

export type BossStrike = Pick<BossFsm, "cycle" | "segment">;
export interface BossBeat {
  windupSec: number;
  activeSec: number;
  recoverySec: number;
  delayedSlash?: boolean;
}

export function createBossFsm(): BossFsm {
  return {
    phase: "probe",
    tier: 1,
    remainingSec: BOSS_TIMING.probeSec,
    durationSec: BOSS_TIMING.probeSec,
    cycle: 0,
    segment: 0,
    striking: false,
    parryMask: 0,
    profile: 0,
  };
}

function enter(
  state: BossFsm,
  phase: BossPhase,
  sec: number,
  striking = false,
) {
  state.phase = phase;
  state.remainingSec = state.durationSec = sec;
  state.striking = striking;
}

export function updateBossTier(state: BossFsm, healthRatio: number): boolean {
  if (state.tier === 2 || healthRatio >= 0.5) return false;
  state.tier = 2;
  return true;
}

export function bossIsTelling(state: BossFsm): boolean {
  return (
    state.phase === "windup" || (state.phase === "combo" && !state.striking)
  );
}

type ParryTiming = "open" | "perfect" | null;

function usesDelayedSlash(state: BossFsm, beat?: BossBeat) {
  return !!beat?.delayedSlash && (state.cycle + state.segment) % 2 === 0;
}

function windupDuration(state: BossFsm, beat: BossBeat) {
  const base = beat.windupSec * (state.tier === 2 ? 0.72 : 1);
  return base + (usesDelayedSlash(state, beat) ? BOSS_TIMING.delaySec : 0);
}

/** Keeps old tells normal and recognizes either tier's already-announced duration. */
export function bossWindupCue(state: BossFsm, beat?: BossBeat) {
  if (!bossIsTelling(state)) return;
  const { delaySec, delayProgress, parrySec, perfectSec } = BOSS_TIMING;
  const scaled = state.durationSec - delaySec;
  const delayed =
    beat !== undefined &&
    usesDelayedSlash(state, beat) &&
    (Math.abs(beat.windupSec - scaled) < 1e-8 ||
      Math.abs(beat.windupSec * 0.72 - scaled) < 1e-8);
  const age = state.durationSec - state.remainingSec;
  const holdStart = scaled * delayProgress;
  const holdEnd = holdStart + delaySec;
  const holding = delayed && age >= holdStart - 1e-9 && age < holdEnd - 1e-9;
  const progress = delayed
    ? holding
      ? delayProgress
      : (age - (age >= holdEnd - 1e-9 ? delaySec : 0)) / scaled
    : age / state.durationSec;
  const open = delayed ? age >= holdEnd - 1e-9 : state.remainingSec <= parrySec;
  const parry: ParryTiming = open
    ? state.remainingSec <= perfectSec
      ? "perfect"
      : "open"
    : null;
  return { progress, delayed, holding, parry };
}

export function bossParryTiming(state: BossFsm, beat?: BossBeat): ParryTiming {
  return bossWindupCue(state, beat)?.parry ?? null;
}

export function bossStrikeToken(state?: BossFsm): BossStrike | undefined {
  if (state?.phase === "combo" && state.striking)
    return { cycle: state.cycle, segment: state.segment };
}

export function bossDamageMultiplier(state?: BossFsm): number {
  return state?.phase === "staggered" ? BOSS_TIMING.damageMultiplier : 1;
}

/** Called after an actual defense, or after a perfectly timed counter hit from the same cycle. */
export function registerBossParry(
  state: BossFsm,
  source: BossStrike,
  perfect = false,
): boolean {
  if (source.cycle !== state.cycle || source.segment > state.segment)
    return false;
  if (perfect) {
    if (state.phase === "probe" || state.phase === "staggered") return false;
  } else {
    if (state.phase !== "combo") return false;
    // A delayed projectile may still belong to an earlier segment of this combo.
    const bit = 1 << source.segment;
    if (state.parryMask & bit) return false;
    const hadParry = state.parryMask !== 0;
    state.parryMask |= bit;
    if (!hadParry) return false;
  }
  enter(state, "staggered", BOSS_TIMING.staggerSec);
  return true;
}

export function interruptBossCombo(state: BossFsm): void {
  if (bossIsTelling(state) || state.phase === "combo")
    enter(state, "recover", 0.4);
}

/** Returns cues to lock aim or start a strike. Existing warnings keep their announced timing. */
export function advanceBossFsm(
  state: BossFsm,
  sec: number,
  ready: boolean,
  beats: readonly [BossBeat, BossBeat, BossBeat],
): "tell" | "strike" | undefined {
  state.remainingSec = Math.max(0, state.remainingSec - sec);
  if (state.remainingSec > 1e-9) return;
  const current = beats[state.segment];
  switch (state.phase) {
    case "probe":
      if (!ready) return;
      state.segment = state.parryMask = 0;
      state.cycle++;
      enter(state, "windup", windupDuration(state, beats[0]));
      return "tell";
    case "windup":
      enter(state, "combo", current.activeSec, true);
      return "strike";
    case "combo":
      if (!state.striking) {
        enter(state, "combo", current.activeSec, true);
        return "strike";
      }
      if (state.segment + 1 >= state.tier + 1) {
        enter(state, "recover", current.recoverySec);
        return;
      }
      state.segment++;
      enter(state, "combo", windupDuration(state, beats[state.segment]));
      return "tell";
    default:
      enter(state, "probe", BOSS_TIMING.probeSec);
      return;
  }
}
