import {
  count,
  fields,
  invalid,
  list,
  nonnegative,
  number,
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

const procedural = shape({
  wave: oneOf("sine", "triangle", "sawtooth", "square", "noise"),
  frequency: number(20, 12000),
  ...fields("attack decay sustain release", number(0.001, 0.8)),
  gain: ratio,
  ...fields("slide pitchJump", optional(number(-12000, 12000))),
  filterHz: optional(number(20, 12000)),
  delay: optional(number(0, 0.3)),
});

export function validateSounds(value: unknown, path: string) {
  shape({
    ...fields(
      "dusk raidWind raidGrowl raidClose sanityWhisper coldWarning stormWarning mythFoxBells mythWarmMist mythIndra mythSnowChime mythParadeDrum",
      list(cue, 1),
    ),
    procedural: shape(
      fields(
        "materialWood materialIce materialCrystal materialFlesh inkBrush inkAbsorb inkBreak inkChain darkFootstep twigSnap pressureHeart pressurePine",
        procedural,
      ),
    ),
  })(value, path);
  const { procedural: _presets, ...tonesByKey } = record(value, path);
  for (const [key, tones] of Object.entries(tonesByKey)) {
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
  inkPolarity: shape({
    breakHitstopMs: nonnegative,
    breakShake: shape({ intensity: ratio, durationMs: nonnegative }),
  }),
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
  director: shape({
    ...fields("arcSec breathHz pulseIntervalSec", positive),
    ...fields("paperColor frostColor", rgb),
    ...fields("vignetteBoost vignetteInset", ratio),
    arcPoolSize: number(1, 12, true),
    breathZoom: number(0, 0.02),
  }),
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
