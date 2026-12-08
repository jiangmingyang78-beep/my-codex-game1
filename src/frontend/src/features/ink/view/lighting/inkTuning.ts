export interface InkTuningParams {
  impactFlashMs: number;
  edgeWidth: number;
  paperWorldScale: number;
  kasureThreshold: number;
  vermilionStrength: number;
}

export const DEFAULT_INK_TUNING: Readonly<InkTuningParams> = {
  impactFlashMs: 48,
  edgeWidth: 1.0,
  paperWorldScale: 1.0,
  kasureThreshold: 0.66,
  vermilionStrength: 1.0,
};

export const inkTuning: InkTuningParams = { ...DEFAULT_INK_TUNING };

function clampFinite(
  val: number | undefined,
  lo: number,
  hi: number,
  fallback: number,
): number {
  return typeof val === "number" && Number.isFinite(val)
    ? Math.max(lo, Math.min(hi, val))
    : fallback;
}

export function patchInkTuning(
  patch: Partial<InkTuningParams>,
): InkTuningParams {
  inkTuning.impactFlashMs = clampFinite(
    patch.impactFlashMs,
    16,
    160,
    inkTuning.impactFlashMs,
  );
  inkTuning.edgeWidth = clampFinite(
    patch.edgeWidth,
    0.25,
    2.5,
    inkTuning.edgeWidth,
  );
  inkTuning.paperWorldScale = clampFinite(
    patch.paperWorldScale,
    0.5,
    3.0,
    inkTuning.paperWorldScale,
  );
  inkTuning.kasureThreshold = clampFinite(
    patch.kasureThreshold,
    0.35,
    0.95,
    inkTuning.kasureThreshold,
  );
  inkTuning.vermilionStrength = clampFinite(
    patch.vermilionStrength,
    0.0,
    2.0,
    inkTuning.vermilionStrength,
  );
  return inkTuning;
}

export function resetInkTuning(): InkTuningParams {
  return Object.assign(inkTuning, DEFAULT_INK_TUNING);
}
