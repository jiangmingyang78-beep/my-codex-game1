const HARVEST_SCALE = [0, 2, 4, 7, 9] as const;
export const MAX_HARVEST_PITCH_INDEX = 10;

export function harvestPitchIndex(index: number): number {
  return Number.isFinite(index)
    ? Math.min(MAX_HARVEST_PITCH_INDEX, Math.max(0, Math.trunc(index)))
    : 0;
}

/** C5 major pentatonic, capped two octaves above the root. */
export function harvestFrequency(index: number): number {
  const pitch = harvestPitchIndex(index);
  const octave = Math.floor(pitch / HARVEST_SCALE.length);
  const semitones = HARVEST_SCALE[pitch % HARVEST_SCALE.length];
  return 523.251 * 2 ** (octave + semitones / 12);
}

export interface ZzfxVoice {
  frequency: number;
  duration: number;
  gain: number;
  wave?: "sine" | "triangle" | "metal";
  sweep?: number;
  noise?: number;
  start?: number;
  attack?: number;
}

const PRESETS = {
  chemistrySteam: [
    { frequency: 3100, duration: 0.15, sweep: -1400, noise: 0.75, gain: 0.13 },
  ],
  chemistryIce: [
    { frequency: 2100, duration: 0.1, sweep: 750, wave: "metal", gain: 0.16 },
  ],
  chemistryBreak: [
    { frequency: 210, duration: 0.18, sweep: -135, noise: 0.48, gain: 0.24 },
  ],
  chemistryCrystal: [
    { frequency: 1109, duration: 0.19, wave: "metal", gain: 0.13 },
  ],
  postureBreak: [
    {
      frequency: 166,
      duration: 0.25,
      gain: 0.26,
      wave: "triangle",
      sweep: -88,
      noise: 0.22,
    },
    { frequency: 87, duration: 0.17, gain: 0.16, start: 0.04 },
  ],
  riposteClang: [
    { frequency: 1320, duration: 0.25, gain: 0.34, wave: "metal", sweep: -110 },
    { frequency: 2310, duration: 0.14, gain: 0.22, wave: "metal", noise: 0.3 },
  ],
  bowRelease: [
    {
      frequency: 380,
      duration: 0.09,
      gain: 0.23,
      wave: "triangle",
      sweep: -145,
    },
    { frequency: 765, duration: 0.035, gain: 0.09, sweep: -240 },
  ],
  copperBreak: [
    {
      frequency: 1670,
      duration: 0.12,
      gain: 0.27,
      wave: "metal",
      start: 0.032,
      sweep: -85,
    },
    { frequency: 2480, duration: 0.075, gain: 0.16, start: 0.046 },
  ],
  distantThunder: [
    {
      frequency: 108,
      duration: 0.5,
      gain: 0.15,
      wave: "triangle",
      sweep: -70,
      noise: 0.52,
      attack: 0.08,
      start: 0.09,
    },
    {
      frequency: 54,
      duration: 0.6,
      gain: 0.11,
      sweep: -26,
      attack: 0.12,
      start: 0.16,
    },
  ],
  iceShatter: [
    {
      frequency: 2390,
      duration: 0.16,
      gain: 0.3,
      wave: "metal",
      sweep: -480,
      noise: 0.7,
    },
    {
      frequency: 1780,
      duration: 0.22,
      gain: 0.18,
      wave: "metal",
      start: 0.035,
      noise: 0.5,
    },
  ],
  torchFlare: [
    {
      frequency: 136,
      duration: 0.37,
      gain: 0.3,
      wave: "triangle",
      sweep: -100,
      attack: 0.027,
    },
    {
      frequency: 96,
      duration: 0.31,
      gain: 0.24,
      wave: "triangle",
      noise: 0.72,
      attack: 0.032,
    },
  ],
  campChord: [
    { frequency: 261.626, duration: 0.42, gain: 0.18, wave: "triangle" },
    {
      frequency: 329.628,
      duration: 0.4,
      gain: 0.15,
      wave: "triangle",
      start: 0.024,
    },
    {
      frequency: 392,
      duration: 0.39,
      gain: 0.13,
      wave: "triangle",
      start: 0.047,
    },
  ],
  fishingSplash: [
    { frequency: 1380, duration: 0.13, gain: 0.23, sweep: -860, noise: 0.4 },
    { frequency: 1990, duration: 0.085, gain: 0.14, sweep: 290, start: 0.023 },
  ],
  fishingCatch: [
    { frequency: 523.251, duration: 0.13, gain: 0.24, wave: "triangle" },
    {
      frequency: 659.255,
      duration: 0.14,
      gain: 0.21,
      wave: "triangle",
      start: 0.06,
    },
    {
      frequency: 783.991,
      duration: 0.19,
      gain: 0.19,
      wave: "triangle",
      start: 0.12,
    },
  ],
  buildBounce: [
    {
      frequency: 284,
      duration: 0.18,
      gain: 0.34,
      wave: "triangle",
      sweep: -170,
    },
    {
      frequency: 505,
      duration: 0.08,
      gain: 0.19,
      wave: "triangle",
      start: 0.035,
      noise: 0.24,
    },
  ],
} satisfies Record<string, ZzfxVoice[]>;

export type ZzfxName = keyof typeof PRESETS | "harvestPop";

export function isZzfxName(name: string): name is ZzfxName {
  return name === "harvestPop" || Object.hasOwn(PRESETS, name);
}

export function zzfxPreset(
  name: ZzfxName,
  pitchIndex: number,
): readonly ZzfxVoice[] {
  if (name !== "harvestPop") return PRESETS[name];
  const frequency = harvestFrequency(pitchIndex);
  return [
    {
      frequency,
      duration: 0.12,
      gain: 0.27,
      wave: "triangle",
      sweep: frequency * 0.12,
    },
    { frequency: frequency * 2, duration: 0.065, gain: 0.12 },
  ];
}
