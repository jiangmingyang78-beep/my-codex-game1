import combatFeelPresetsData from "@/data/combatFeelPresets.json";
import type { ObjectKind } from "@/systems/world/worldTypes";
import { RENDER_DEPTH } from "../renderDepth";

type WindupTimerMode = "remaining" | "elapsed";

interface HitstopPreset {
  heroStrikeMs: number;
  killMs: number;
  heroHurtMs: number;
  globalCooldownMs: number;
}

export interface ShakeSpec {
  intensity: number;
  durationMs: number;
}

interface ShakePreset {
  heroStrike: ShakeSpec;
  kill: ShakeSpec;
  heroHurt: ShakeSpec;
  blast: ShakeSpec;
}

export interface InputBufferPreset {
  attackMs: number;
  dashMs: number;
  interactMs: number;
}

export interface TelegraphPreset {
  windupTimerMode: WindupTimerMode;
  groundDepth: number;
  fillColor: number;
  outlineColor: number;
  borderColor: number;
  commitFlashColor: number;
  commitWindowSec: number;
  fillAlpha: number;
  progressAlpha: number;
  lineWidthPx: number;
  projectileAimAlpha: number;
}

interface QolPreset {
  damagePoolSize: number;
  fontFamily: string;
  fontSize: string;
  interactDepth: number;
  interactColors: Partial<Record<ObjectKind, number>>;
  interactDefaultColor: number;
  bossPointerDepth: number;
  bossPointerColor: number;
  bossPointerMarginPx: number;
}

export interface CombatFeelPresets {
  hitstop: HitstopPreset;
  shake: ShakePreset;
  inputBuffer: InputBufferPreset;
  inkPolarity: { breakHitstopMs: number; breakShake: ShakeSpec };
  telegraph: TelegraphPreset;
  qol: QolPreset;
}

const { telegraph, qol, ...presets } = combatFeelPresetsData;
const { windupTimerMode, ...telegraphStyle } = telegraph;

if (windupTimerMode !== "remaining" && windupTimerMode !== "elapsed") {
  throw new Error("Invalid windupTimerMode in combatFeelPresets.json");
}

export const COMBAT_FEEL_PRESETS: CombatFeelPresets = {
  ...presets,
  telegraph: {
    windupTimerMode,
    groundDepth: RENDER_DEPTH.telegraph,
    ...telegraphStyle,
  },
  qol: {
    damagePoolSize: qol.damagePoolSize,
    fontFamily: qol.fontFamily,
    fontSize: qol.fontSize,
    interactDepth: RENDER_DEPTH.interact,
    interactColors: qol.interactColors,
    interactDefaultColor: qol.interactDefaultColor,
    bossPointerDepth: RENDER_DEPTH.bossPointer,
    bossPointerColor: qol.bossPointerColor,
    bossPointerMarginPx: qol.bossPointerMarginPx,
  },
};
