import { chunkCoordinate, chunkKey } from "@/core/dirtyChunkManager";
import { EVT, makeEvent } from "@/core/events";
import type { InkTile } from "@/core/inkGestureCommand";
import { drawStream } from "@/core/rngStreams";
import { tileDisk } from "@/core/spatialHash";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { hasInkCounterThreat } from "@/systems/combat/riposteTell";
import { forceCycleWeather } from "../../../systems/survival/weatherSystem";
import { shiftTimedLights } from "../../../systems/world/runLight";
import { runTerrain } from "../../../systems/world/runTerrain";
import {
  INK_GESTURE,
  INK_LIMITS,
  INK_RESONANCE,
  type InkActionKey,
} from "./inkAbilityConfig";
import { INK_CUE, inkCue } from "./inkCues";
import {
  applyInkHpPenalty,
  coarseInkCost,
  inkHpPenaltyRoom,
  inkPenaltyForCells,
} from "./inkEffects";
import {
  collectInkLights,
  getInkState,
  isInsideInkSeal,
  isTileScarred,
  sampleInkPolarity,
  scarKey,
} from "./inkPolarity";
import { inkResonance } from "./inkResonance";
import { requestInkStageStep } from "./inkStageRequest";
import { revertInkColor, toggleInkSeal } from "./inkWorldSim";

const coarseOffsets = tileDisk(INK_LIMITS.coarseReshapeRadiusTiles);
const reshapeRadius = INK_LIMITS.reshapeRadiusTiles;
const reshapeOffsets = tileDisk(reshapeRadius);
const rim = new Uint8Array(reshapeOffsets.length / 2);
for (let i = 0; i < reshapeOffsets.length; i += 2)
  rim[i / 2] = Number(
    Math.hypot(reshapeOffsets[i], reshapeOffsets[i + 1]) >=
      reshapeRadius - 1.05,
  );
const candidateSlots = new WeakMap<RunState, Uint8Array>();

function advanceClockToOppositePhase(state: RunState, sys: Systems): void {
  const { daySec, nightSec } = sys.data.balance.clock;
  const cycle = daySec + nightSec;
  const offset = ((state.elapsedSec % cycle) + cycle) % cycle;
  const previousTime = state.elapsedSec;
  const cycleBase = state.elapsedSec - offset;
  if (state.phase === "night") {
    state.elapsedSec = cycleBase + cycle + daySec * 0.5;
  } else {
    state.elapsedSec = cycleBase + daySec + nightSec * 0.5;
  }
  shiftTimedLights(state, state.elapsedSec - previousTime);
}

/** Executes 「改天换地」: coarse scramble in stages 0-3, or precision ink-sketch baking in stage 4. */
export function castReshapeHeavenEarth(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
  invert = false,
  center?: InkTile,
): void {
  const ink = getInkState(state);
  if (ink.reshapeCooldownSec > 0) {
    events.push(
      makeEvent(EVT.useRefused, state.hero.x, state.hero.y, {
        reason: "reshape_cooldown",
        message: `Reshape ready in ${Math.ceil(ink.reshapeCooldownSec)}s.`,
      }),
    );
    return;
  }

  const { world } = sys;
  const size = world.tileSize;
  const cx = center?.x ?? Math.floor(state.hero.x / size);
  const cy = center?.y ?? Math.floor(state.hero.y / size);
  const cueX = center ? (cx + 0.5) * size : state.hero.x;
  const cueY = center ? (cy + 0.5) * size : state.hero.y;
  const terrain = runTerrain(state, sys);
  const dirtySet = new Set<number | string>();
  const scarTiles: { tx: number; ty: number }[] = [];
  let modifiedCells = 0;

  if (ink.stage < 4) {
    // Coarse reshape (stages 0-3): rough local terrain scramble + weather perturbation + steep direct cost.
    const salt = Math.floor(drawStream(state, "ink") * 2 ** 32);
    for (let i = 0; i < coarseOffsets.length; i += 2) {
      const tx = cx + coarseOffsets[i];
      const ty = cy + coarseOffsets[i + 1];
      if (
        tx < 0 ||
        ty < 0 ||
        tx >= world.widthTiles ||
        ty >= world.heightTiles ||
        isInsideInkSeal(state, tx, ty) ||
        isTileScarred(state, tx, ty) ||
        terrain.fireproof(tx, ty)
      )
        continue;
      const hash = ((tx * 73856093) ^ (ty * 19349663) ^ salt) & 3;
      if (hash === 0) state.elements.scorch(tx, ty, 24, terrain, events);
      else if (hash === 1) state.elements.freeze(tx, ty, terrain, events, true);
      else state.elements.meltGround(tx, ty, events, false);
      state.elements.terrainChanged(tx, ty);
      dirtySet.add(chunkKey(chunkCoordinate(tx), chunkCoordinate(ty)));
      modifiedCells++;
    }
    coarseInkCost(state.hero);
    ink.reshapeCooldownSec = INK_LIMITS.reshapeCooldownSec;
    ink.erosionSec = Math.max(
      ink.erosionSec,
      INK_LIMITS.erosionDurationSec * 0.7,
    );
    const weatherChanged = state.weather.weatherId !== "blizzard";
    forceCycleWeather(state.weather, "blizzard", 35);
    const dirtyChunkIds = Array.from(dirtySet, String);
    inkCue(events, INK_CUE.rewrite, cueX, cueY, {
      stage: ink.stage,
      inverted: false,
      modifiedCells,
      dirtyChunkIds,
      scarTiles,
      weatherCleared: false,
      weatherChanged,
      phaseFlipped: false,
      hpCapPenalty: 0,
    });
    return;
  }

  // Stage 4 「归墨」: 提笔改画 -> 阴阳倒转 -> 落墨成实 -> 飞白界痕 -> 留白重题.
  const windowSec = INK_RESONANCE.perfectWindowSec;
  const canCounter =
    invert &&
    !isInsideInkSeal(state, cx, cy) &&
    hasInkCounterThreat(state, sys, windowSec);
  if (invert) ink.inverted = !ink.inverted;
  const lights = collectInkLights(state, sys);
  let candidates = candidateSlots.get(state);
  if (!candidates) {
    candidates = new Uint8Array(reshapeOffsets.length / 2);
    candidateSlots.set(state, candidates);
  }
  candidates.fill(0);
  for (let i = 0; i < reshapeOffsets.length; i += 2) {
    const tx = cx + reshapeOffsets[i];
    const ty = cy + reshapeOffsets[i + 1];
    if (
      tx < 0 ||
      ty < 0 ||
      tx >= world.widthTiles ||
      ty >= world.heightTiles ||
      isInsideInkSeal(state, tx, ty) ||
      isTileScarred(state, tx, ty) ||
      terrain.fireproof(tx, ty)
    )
      continue;
    const sample = sampleInkPolarity(state, sys, tx, ty, lights, ink.inverted);
    candidates[i / 2] = sample.polarity === "PAPER_WHITE" ? 1 : 2;
  }

  // Read every candidate's original polarity before rewriting any neighbor.
  for (let i = 0; i < reshapeOffsets.length; i += 2) {
    const polarity = candidates[i / 2];
    if (!polarity) continue;
    const tx = cx + reshapeOffsets[i];
    const ty = cy + reshapeOffsets[i + 1];
    if (polarity === 1) {
      // Safe passable surface: neutralize scorch/frost into clear melted passage.
      state.elements.blastGround(tx, ty, true, events);
    } else {
      // Harsh ink terrain: scorched abyss / frost hazard.
      state.elements.scorch(tx, ty, 45, terrain, events);
    }
    state.elements.terrainChanged(tx, ty);
    dirtySet.add(chunkKey(chunkCoordinate(tx), chunkCoordinate(ty)));
    modifiedCells++;
    if (rim[i / 2]) {
      ink.scarMask.add(scarKey(tx, ty));
      scarTiles.push({ tx, ty });
    }
  }

  // Blood-as-ink: tiered max HP cap reduction with safe floor.
  const rawPenalty = inkPenaltyForCells(modifiedCells);
  const appliedPenalty = canCounter
    ? 0
    : applyInkHpPenalty(state, sys, rawPenalty);
  if (canCounter) {
    const resonance = inkResonance(state);
    resonance.heldHpPenalty = Math.min(
      rawPenalty,
      inkHpPenaltyRoom(state, sys),
    );
    resonance.invertSec = windowSec;
  }

  ink.recentModifiedCells += modifiedCells;
  ink.erosionSec = Math.max(ink.erosionSec, INK_LIMITS.erosionDurationSec);
  ink.reshapeCooldownSec = INK_LIMITS.reshapeCooldownSec;

  ink.pendingScroll = true;
  // Blank-space retitle: clear extreme weather and flip day/night phase.
  advanceClockToOppositePhase(state, sys);
  const clearDuration = center ? INK_GESTURE.clearSec : 90;
  forceCycleWeather(state.weather, "clear", clearDuration);
  state.weather.clearUntilSec = state.elapsedSec + clearDuration;
  const dirtyChunkIds = Array.from(dirtySet, String);

  inkCue(events, invert ? INK_CUE.flip : INK_CUE.rewrite, cueX, cueY, {
    stage: 4,
    inverted: invert,
    modifiedCells,
    dirtyChunkIds,
    scarTiles,
    weatherCleared: true,
    phaseFlipped: true,
    hpCapPenalty: appliedPenalty,
  });
}

export function dispatchInkAction(
  state: RunState,
  sys: Systems,
  action: InkActionKey,
  events: GameEvent[],
  damage?: (amount: number, cause: string) => boolean,
): void {
  if (action === "step_stage") requestInkStageStep(state, events);
  else if (action === "revert_color") {
    const current = inkResonance(state);
    if (current.heldHpPenalty)
      applyInkHpPenalty(state, sys, current.heldHpPenalty);
    revertInkColor(state, events, damage);
  } else if (action === "toggle_seal") toggleInkSeal(state, sys, events);
  else if (action === "reshape")
    castReshapeHeavenEarth(state, sys, events, false);
  else if (action === "reshape_invert")
    castReshapeHeavenEarth(state, sys, events, true);
}
