import { checkpointMemory } from "@/core/checkpointMemory";
import type { EnemyInkPolarity } from "@/core/features/inkTypes";
import type { EnemyState, RunState } from "@/core/types";
import { rules } from "../runtimeRules";
import type { RiposteElement } from "../world/elementGrid";
import type { BossStrike } from "./bossFsm";

export type RiposteTrigger = "telegraph_dash" | "dash_iframe" | "buckler_block";

export interface RiposteArmedPayload {
  trigger: RiposteTrigger;
  durationSec: number;
  elements?: RiposteElement[];
  perfect?: true;
}

export interface RiposteStrikePayload {
  hitCount: number;
  damage: number;
  dirX: number;
  dirY: number;
  rangePx: number;
  lightRestored: number;
  adventure?: true;
}

export interface RiposteSnapshot {
  armed: boolean;
  armedSec: number;
  icdSec: number;
  triggerKind: RiposteTrigger | null;
  attemptSec: number;
  postureBroken: boolean;
  postureBrokenSec: number;
}

export interface RiposteSource {
  x: number;
  y: number;
  enemyId?: string;
  inkPolarity?: EnemyInkPolarity;
  bossStrike?: BossStrike;
  perfect?: boolean;
}

interface PerfectCounter {
  enemyId: string;
  strike: BossStrike;
}

export interface ConsumedRiposte {
  triggerKind: RiposteTrigger | null;
  sourceX: number | null;
  sourceY: number | null;
  perfectCounter?: PerfectCounter;
}

export const RIPOSTE_CONFIG = {
  windowSec: 1.4,
  icdSec: 0.9,
  telegraphCommitSec: 0.25,
  activeDefenseSec: rules.riposte?.activeDefenseSec ?? 0.25,
  postureBrokenSec: rules.riposte?.postureBrokenSec ?? 0.45,
  postureDamageMult: rules.riposte?.postureDamageMult ?? 1.3,
  lungeTiles: 1.6,
  thrustInvulnSec: 0.16,
  rangeBonusTiles: 0.85,
  arcDegrees: 52,
  damageMult: 1.75,
  knockbackSpeed: 210,
  knockbackSec: 0.18,
  lightOnHit: 5,
  dashCooldownRefundSec: 0.45,
  bossDashRefundSec: 0.85,
} as const;

interface KnockbackEntry {
  vx: number;
  vy: number;
  sec: number;
}

export interface RiposteRuntime {
  armedSec: number;
  icdSec: number;
  triggerKind: RiposteTrigger | null;
  sourceX: number | null;
  sourceY: number | null;
  perfectCounter?: PerfectCounter;
  knockback: Map<string, KnockbackEntry>;
  attemptSec: number;
  postureBrokenSec: number;
  successfulDash?: { x: number; y: number };
  spentTells: Map<
    EnemyState,
    { id: string; strike?: BossStrike; leftWindup: boolean }
  >;
}

/** In-memory only: riposte state is never persisted in RunState. */
const runtimes = checkpointMemory<RunState, RiposteRuntime>();

export function peekRiposteRuntime(
  state: RunState,
): RiposteRuntime | undefined {
  return runtimes.get(state);
}

export function runtimeFor(state: RunState): RiposteRuntime {
  let rt = runtimes.get(state);
  if (!rt) {
    rt = {
      armedSec: 0,
      icdSec: 0,
      triggerKind: null,
      sourceX: null,
      sourceY: null,
      knockback: new Map(),
      attemptSec: 0,
      postureBrokenSec: 0,
      spentTells: new Map(),
    };
    runtimes.set(state, rt);
  }
  return rt;
}

/** Read-only snapshot for presentation and HUD layers. */
export function getRiposteState(state: RunState): RiposteSnapshot {
  const rt = runtimes.get(state);
  const armedSec = rt?.armedSec ?? 0;
  const postureBrokenSec = rt?.postureBrokenSec ?? 0;
  return {
    armed: armedSec > 0,
    armedSec,
    icdSec: rt?.icdSec ?? 0,
    triggerKind: armedSec > 0 ? (rt?.triggerKind ?? null) : null,
    attemptSec: rt?.attemptSec ?? 0,
    postureBroken: postureBrokenSec > 0,
    postureBrokenSec,
  };
}

export function isPostureBroken(state: RunState): boolean {
  return (runtimes.get(state)?.postureBrokenSec ?? 0) > 0;
}

export function postureDamageMultiplier(state: RunState): number {
  return isPostureBroken(state) ? RIPOSTE_CONFIG.postureDamageMult : 1;
}

/** Consumes an active riposte charge if available, returning its metadata or null. */
export function consumeRiposte(state: RunState): ConsumedRiposte | null {
  const rt = runtimes.get(state);
  if (!rt || rt.armedSec <= 0) return null;
  const meta: ConsumedRiposte = {
    triggerKind: rt.triggerKind,
    sourceX: rt.sourceX,
    sourceY: rt.sourceY,
    perfectCounter: rt.perfectCounter,
  };
  rt.armedSec = 0;
  rt.triggerKind = null;
  rt.sourceX = null;
  rt.sourceY = null;
  rt.perfectCounter = undefined;
  return meta;
}
