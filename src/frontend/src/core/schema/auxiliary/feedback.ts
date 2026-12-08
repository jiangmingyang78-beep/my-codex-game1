import {
  count,
  fields,
  invalid,
  list,
  nonnegative,
  oneOf,
  optional,
  positive,
  ratio,
  record,
  shape,
  string,
} from "@/core/schemaChecks";
import { keyed, rgb } from "./checks";

const cue = shape({
  type: oneOf("sine", "square", "sawtooth", "triangle", "wind"),
  freq: positive,
  endFreq: optional(positive),
  start: nonnegative,
  dur: positive,
  attackSec: optional(nonnegative),
  gain: ratio,
});

export function validateSounds(value: unknown, path: string) {
  shape(
    fields(
      "dusk raidWind raidGrowl raidClose sanityWhisper coldWarning stormWarning mythFoxBells mythWarmMist mythIndra mythSnowChime mythParadeDrum",
      list(cue, 1),
    ),
  )(value, path);
  for (const [key, tones] of Object.entries(record(value, path))) {
    for (const [i, tone] of (
      tones as { attackSec?: number; dur: number }[]
    ).entries())
      if (tone.attackSec !== undefined && tone.attackSec >= tone.dur)
        invalid(`${path}.${key}[${i}].attackSec`, "must be shorter than dur");
  }
}

export const validateCombatFeel = shape({
  hitstop: shape(
    fields("heroStrikeMs killMs heroHurtMs globalCooldownMs", nonnegative),
  ),
  shake: shape(
    fields(
      "heroStrike kill heroHurt blast",
      shape({
        intensity: ratio,
        durationMs: nonnegative,
      }),
    ),
  ),
  inputBuffer: shape(fields("attackMs dashMs interactMs", nonnegative)),
  telegraph: shape({
    windupTimerMode: oneOf("remaining", "elapsed"),
    ...fields("fillColor outlineColor borderColor commitFlashColor", rgb),
    ...fields("fillAlpha progressAlpha projectileAimAlpha", ratio),
    commitWindowSec: nonnegative,
    lineWidthPx: positive,
  }),
  qol: shape({
    damagePoolSize: count,
    fontFamily: string,
    fontSize: string,
    interactColors: (value, path) =>
      keyed(
        value,
        path,
        oneOf(
          "campfire",
          "gate",
          "beacon",
          "node",
          "explosive_barrel",
          "oil_barrel",
          "story_prop",
          "relay_socket",
          "mirror_lamp",
        ),
        rgb,
      ),
    interactDefaultColor: rgb,
    bossPointerColor: rgb,
    bossPointerMarginPx: nonnegative,
  }),
});

const atmosphere = shape({
  flamePalette: shape(fields("core mid ember", rgb)),
  nightTint: shape({ duskColor: rgb, nightColor: rgb, maxNightAlpha: ratio }),
  flicker: shape({
    ...fields("speedA speedB radiusJitterPx", nonnegative),
    alphaJitter: ratio,
    lowLightThreshold: ratio,
  }),
  slash: shape({
    durationMs: positive,
    highlightAtMs: nonnegative,
    ...fields("highlightColor coreColor trailColor", rgb),
  }),
  dashGhost: shape({
    poolSize: count,
    ...fields("spawnIntervalMs fadeDurationMs", positive),
    tint: rgb,
    startAlpha: ratio,
  }),
  footprints: shape({
    maxCount: count,
    stepDistancePx: positive,
    holdSec: nonnegative,
    fadeSec: positive,
    color: rgb,
    alpha: ratio,
  }),
  vignette: shape({ lowLightColor: rgb, maxAlpha: ratio }),
});

export function validateAtmosphere(value: unknown, path: string) {
  atmosphere(value, path);
  const { durationMs, highlightAtMs } = record(
    record(value, path).slash,
    `${path}.slash`,
  );
  if (Number(highlightAtMs) > Number(durationMs))
    invalid(`${path}.slash.highlightAtMs`, "must not exceed durationMs");
}
