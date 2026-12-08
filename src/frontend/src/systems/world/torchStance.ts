import { checkpointMemory } from "@/core/checkpointMemory";
import { EVT, makeEvent } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { capDimConcealment, emberBoonModifiers } from "../combat/emberBoons";
import { isEternalRun } from "../eternal/eternalRuntime";

export type TorchStance = "normal" | "flare" | "dim";
export type TorchStanceKey = Exclude<TorchStance, "normal">;

const TORCH_STANCE = {
  normal: { radius: 1, warmth: 1, perception: 1, nightDrain: 1 },
  flare: { radius: 1.5, warmth: 1.45, perception: 1.4, nightDrain: 1 },
  dim: { radius: 0.6, warmth: 0.55, perception: 0.5, nightDrain: 0.5 },
} as const;
export const TORCH_FLARE = {
  durationSec: 3,
  fuelPerSec: 5,
  burnSec: 2,
} as const;

const normal = { stance: "normal", remainingSec: 0 } as const;
const stances = checkpointMemory<
  RunState,
  { stance: TorchStanceKey; remainingSec: number; backstabSpent: boolean }
>();

export function torchStance(
  state: RunState,
): Readonly<{ stance: TorchStance; remainingSec: number }> {
  return stances.get(state) ?? normal;
}

export function torchProfile(state: RunState) {
  return TORCH_STANCE[torchStance(state).stance];
}

export function torchMovementMultiplier(state: RunState, sys: Systems): number {
  return torchStance(state).stance === "flare"
    ? 1 + emberBoonModifiers(state, sys.data.emberBoons).flareMoveSpeed
    : 1;
}

export function torchPerceptionMultiplier(
  state: RunState,
  sys: Systems,
): number {
  const stance = torchStance(state).stance;
  const base = TORCH_STANCE[stance].perception;
  return stance === "dim"
    ? base *
        (1 -
          capDimConcealment(
            emberBoonModifiers(state, sys.data.emberBoons).dimConcealment,
          ))
    : base;
}

export function dimBackstabReady(state: RunState): boolean {
  const active = stances.get(state);
  return active?.stance === "dim" && !active.backstabSpent;
}

export function spendDimBackstab(state: RunState): void {
  const active = stances.get(state);
  if (active?.stance === "dim") active.backstabSpent = true;
}

function setStance(
  state: RunState,
  stance: TorchStance,
  events: GameEvent[],
  durationSec = 0,
) {
  if (stance === "normal") stances.delete(state);
  else
    stances.set(state, {
      stance,
      remainingSec: durationSec,
      backstabSpent: false,
    });
  events.push(
    makeEvent(EVT.torchStance, state.hero.x, state.hero.y, { stance }),
  );
}

export function toggleTorchStance(
  state: RunState,
  key: TorchStanceKey,
  events: GameEvent[],
  sys?: Systems,
) {
  if (isEternalRun(state)) return;
  if (key === "flare" && state.hero.light <= 0) {
    events.push(
      makeEvent(EVT.useRefused, state.hero.x, state.hero.y, {
        reason: "empty_torch",
        message: "Refill the torch before flaring.",
      }),
    );
    return;
  }
  const stance = torchStance(state).stance === key ? "normal" : key;
  const durationSec =
    stance === "flare"
      ? TORCH_FLARE.durationSec +
        (sys
          ? emberBoonModifiers(state, sys.data.emberBoons).flareDurationSec
          : 0)
      : 0;
  setStance(state, stance, events, durationSec);
}

/** Spends the active part of this step, including in daytime and beside campfires. */
export function tickTorchStance(
  state: RunState,
  sec: number,
  events: GameEvent[],
) {
  const active = stances.get(state);
  if (active?.stance !== "flare") return;
  const spentSec = Math.min(active.remainingSec, sec);
  state.hero.light = Math.max(
    0,
    state.hero.light - spentSec * TORCH_FLARE.fuelPerSec,
  );
  active.remainingSec -= spentSec;
  if (active.remainingSec <= 1e-9 || state.hero.light <= 0)
    setStance(state, "normal", events);
}
