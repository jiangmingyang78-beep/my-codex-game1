import { isRecord } from "@/core/saveMigration";
import type { RunState, Systems } from "@/core/types";
import { forEachFireSource } from "../campCircle";
import {
  activeTimedLights,
  darknessAt,
  heldTorchRadius,
} from "../world/runLight";
import { torchStance } from "../world/torchStance";
import {
  INK_LIMITS,
  INK_STAGES,
  type InkPolarity,
  type InkStage,
  type InkStageSpec,
  TILE_BASE_LUMA,
} from "./inkAbilityConfig";

interface InkSealAnchor {
  tx: number;
  ty: number;
  x: number;
  y: number;
  radiusTiles: number;
  active: boolean;
}

export const PAPER_LIGHT_PREFIX = "ink:riposte-paper:";

export interface InkLightInput {
  paper?: boolean;
  x: number;
  y: number;
  radius: number;
  intensity: number;
}

export interface InkPolaritySample {
  polarity: InkPolarity;
  luma: number;
  inverted: boolean;
}

export interface InkWorldState {
  stage: InkStage;
  prevStage: InkStage;
  seal: InkSealAnchor | null;
  scarMask: Set<string>;
  inverted: boolean;
  maxHpPenalty: number;
  recentModifiedCells: number;
  stageCooldownSec: number;
  reshapeCooldownSec: number;
  erosionSec: number;
  backlashSec: number;
  frostSpikeTimer: number;
  hpDrainAccum: number;
  heroPolarity: InkPolarity;
}

const inkStates = new WeakMap<RunState, InkWorldState>();
const lightScratch: InkLightInput[] = [];

export const scarKey = (tx: number, ty: number): string => `${tx},${ty}`;

export function getInkState(state: RunState): InkWorldState {
  let ink = inkStates.get(state);
  if (!ink) {
    ink = {
      stage: 0,
      prevStage: 0,
      seal: null,
      scarMask: new Set(),
      inverted: false,
      maxHpPenalty: 0,
      recentModifiedCells: 0,
      stageCooldownSec: 0,
      reshapeCooldownSec: 0,
      erosionSec: 0,
      backlashSec: 0,
      frostSpikeTimer: 0,
      hpDrainAccum: 0,
      heroPolarity: "PAPER_WHITE",
    };
    inkStates.set(state, ink);
  }
  return ink;
}

export function getInkStageSpec(state: RunState): InkStageSpec {
  return INK_STAGES[getInkState(state).stage];
}

export function isInsideInkSeal(
  state: RunState,
  tx: number,
  ty: number,
): boolean {
  const seal = getInkState(state).seal;
  if (!seal?.active) return false;
  return Math.hypot(tx - seal.tx, ty - seal.ty) <= seal.radiusTiles;
}

export function isTileScarred(
  state: RunState,
  tx: number,
  ty: number,
): boolean {
  return getInkState(state).scarMask.has(scarKey(tx, ty));
}

export function collectInkLights(
  state: RunState,
  sys: Systems,
  out: InkLightInput[] = lightScratch,
): readonly InkLightInput[] {
  out.length = 0;
  forEachFireSource(state, sys, (x, y, radius) => {
    out.push({ x, y, radius, intensity: 1.0 });
  });
  if (getInkState(state).stage === 4) {
    for (const light of activeTimedLights(state)) {
      if (light.id.startsWith(PAPER_LIGHT_PREFIX))
        out.push({ ...light, intensity: 2, paper: true });
    }
    if (torchStance(state).stance === "flare")
      out.push({
        x: state.hero.x,
        y: state.hero.y,
        radius: heldTorchRadius(state, sys),
        intensity: 2,
        paper: true,
      });
  }
  for (const fire of state.elements.lights) {
    out.push({ x: fire.x, y: fire.y, radius: fire.radius, intensity: 0.9 });
  }
  return out;
}

/** CPU-side Stage 4 polarity sampling matching Light2D quadratic falloff (zero gl.readPixels). */
export function sampleInkPolarity(
  state: RunState,
  sys: Systems,
  tx: number,
  ty: number,
  lights?: readonly InkLightInput[],
  invertOverride?: boolean,
): InkPolaritySample {
  const { world, data } = sys;
  const ambientLight = 1 - darknessAt(state.elapsedSec, data.balance.clock);
  const inBounds =
    tx >= 0 && ty >= 0 && tx < world.widthTiles && ty < world.heightTiles;
  const code = inBounds ? world.tiles[ty * world.widthTiles + tx] : 3;
  let baseLuma = TILE_BASE_LUMA[code] ?? 0.45;
  const cell = state.elements.at(tx, ty);
  if (cell?.burning) baseLuma = Math.max(baseLuma, 0.92);
  else if (cell?.scorched) baseLuma *= 0.42;
  else if (cell?.frostZone) baseLuma = Math.min(1, baseLuma + 0.18);
  else if (cell?.meltedSnow) baseLuma *= 0.65;

  const px = (tx + 0.5) * world.tileSize;
  const py = (ty + 0.5) * world.tileSize;
  const sources = lights ?? collectInkLights(state, sys);
  let paperLight = 0;
  let lightAccum = ambientLight * 0.62;
  for (let i = 0; i < sources.length; i++) {
    const s = sources[i];
    if (s.radius <= 0) continue;
    const d = Math.hypot(px - s.x, py - s.y);
    if (d >= s.radius) continue;
    const att = 1 - d / s.radius;
    if (s.paper) paperLight += att * s.intensity;
    else lightAccum += att * att * s.intensity;
  }

  const terrainLuma = baseLuma * 0.42 + lightAccum * 0.78;
  const luma = Math.min(1, terrainLuma + paperLight * 0.78);
  const inverted = invertOverride ?? getInkState(state).inverted;
  const isPaper = inverted
    ? terrainLuma < INK_LIMITS.polarityThreshold ||
      paperLight * 0.78 >= INK_LIMITS.polarityThreshold
    : luma >= INK_LIMITS.polarityThreshold;
  const polarity: InkPolarity = isPaper ? "PAPER_WHITE" : "INK_BLACK";
  return { polarity, luma, inverted };
}

/** Resolves the current position and lighting before an interaction consumes the tile. */
export function canHarvestInkRift(
  state: RunState,
  sys: Systems,
  tx = Math.floor(state.hero.x / sys.world.tileSize),
  ty = Math.floor(state.hero.y / sys.world.tileSize),
  lights?: readonly InkLightInput[],
): boolean {
  if (getInkState(state).stage !== 4) return false;
  const { widthTiles, heightTiles } = sys.world;
  return (
    tx >= 0 &&
    ty >= 0 &&
    tx < widthTiles &&
    ty < heightTiles &&
    !isInsideInkSeal(state, tx, ty) &&
    !isTileScarred(state, tx, ty) &&
    sampleInkPolarity(state, sys, tx, ty, lights).polarity === "INK_BLACK"
  );
}

interface InkArchive {
  stage: InkStage;
  seal: InkSealAnchor | null;
  scars: string[];
  maxHpPenalty: number;
  inverted: boolean;
}

export function inkArchive(state: RunState): InkArchive | undefined {
  const ink = inkStates.get(state);
  if (
    !ink ||
    (!ink.stage && !ink.seal && !ink.scarMask.size && !ink.maxHpPenalty)
  )
    return undefined;
  return {
    stage: ink.stage,
    seal: ink.seal ? { ...ink.seal } : null,
    scars: [...ink.scarMask],
    maxHpPenalty: ink.maxHpPenalty,
    inverted: ink.inverted,
  };
}

export function restoreInkArchive(
  state: RunState,
  sys: Systems,
  raw: unknown,
): void {
  if (!isRecord(raw)) return;
  const { widthTiles, heightTiles, tileSize } = sys.world;
  const ink = getInkState(state);
  const { stage, seal, scars, maxHpPenalty } = raw;
  if (
    typeof stage === "number" &&
    Number.isInteger(stage) &&
    stage >= 0 &&
    stage <= 4
  ) {
    ink.stage = stage as InkStage;
    ink.prevStage = ink.stage;
  }
  if (isRecord(seal) && seal.active === true) {
    const { tx, ty } = seal;
    if (
      typeof tx === "number" &&
      typeof ty === "number" &&
      Number.isInteger(tx) &&
      Number.isInteger(ty) &&
      tx >= 0 &&
      tx < widthTiles &&
      ty >= 0 &&
      ty < heightTiles
    ) {
      ink.seal = {
        tx,
        ty,
        x: (tx + 0.5) * tileSize,
        y: (ty + 0.5) * tileSize,
        radiusTiles: INK_LIMITS.sealRadiusTiles,
        active: true,
      };
    }
  }
  if (Array.isArray(scars)) {
    for (const key of scars) {
      if (typeof key !== "string" || !/^\d+,\d+$/.test(key)) continue;
      const [tx, ty] = key.split(",").map(Number);
      if (tx < widthTiles && ty < heightTiles)
        ink.scarMask.add(scarKey(tx, ty));
    }
  }
  if (
    typeof maxHpPenalty === "number" &&
    Number.isSafeInteger(maxHpPenalty) &&
    maxHpPenalty >= 0
  )
    ink.maxHpPenalty = maxHpPenalty;
  ink.inverted = raw.inverted === true && ink.stage === 4;
  if (ink.stage === 4) {
    const tx = Math.floor(state.hero.x / tileSize);
    const ty = Math.floor(state.hero.y / tileSize);
    ink.heroPolarity = sampleInkPolarity(state, sys, tx, ty).polarity;
  }
}
