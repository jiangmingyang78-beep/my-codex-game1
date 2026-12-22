// @ts-check

import {
  isAudioMuted,
  lifecycleAudioContext,
  runningAudioMix,
  setAudioMuted,
  unlockAudioContext,
  withSoundEffect,
} from "../audio/audioRuntime";
import {
  isProceduralSound,
  playProceduralCue,
} from "../audio/proceduralSounds";
import { reserveVoice } from "../audio/voiceBudget";
import survivalSounds from "../data/survivalSfx.json";
import { playContextSfx } from "../game/audio/sfx";
import { playZzfx } from "../game/audio/zzfx";
import { createEatReceipt } from "./eatReceipt";
import { createSurvivalClip } from "./survivalClips";

const wetSnowClips = {
  wetSnowLeft: new URL("../assets/survival/wet-snow-left.ogg", import.meta.url)
    .href,
  wetSnowRight: new URL(
    "../assets/survival/wet-snow-right.ogg",
    import.meta.url,
  ).href,
};

/** @type {Record<string, [string, number, number, number][]>} */
const cues = {
  start: [
    ["bell", 0, 0.89, 0.7],
    ["chime", 0.1, 1, 0.58],
  ],
  swing: [["swing", 0, 1, 0.7]],
  hit: [
    ["thud", 0, 1, 0.8],
    ["steel", 0.014, 1, 0.58],
  ],
  block: [["steel", 0, 0.72, 0.52]],
  finisher: [
    ["heavy", 0, 1.14, 0.9],
    ["steel", 0.02, 1.15, 0.62],
  ],
  boss: [
    ["heavy", 0, 0.8, 1],
    ["gate", 0.043, 1.25, 0.59],
    ["steel", 0.035, 0.78, 0.48],
  ],
  hurt: [
    ["thud", 0, 0.8, 0.7],
    ["hurt", 0.021, 1, 0.85],
  ],
  grass: [["grass", 0, 1, 0.55]],
  stone: [["stone", 0, 1, 0.57]],
  stepStone: [["stone", 0, 1.08, 0.16]],
  wetSnowLeft: [["wetSnowLeft", 0, 1, 0.23]],
  wetSnowRight: [["wetSnowRight", 0, 1, 0.23]],
  frost: [["frost", 0, 1, 0.62]],
  // Reserve each distinct voice before repeats. Delays still set playback order.
  heal: [
    ["bell", 0, 1, 0.76],
    ["chime", 0.16, 1.3, 0.5],
    ["bell", 0.095, 1.5, 0.65],
  ],
  seal: [
    ["bell", 0, 1, 0.98],
    ["chime", 0.29, 1.32, 0.6],
    ["bell", 0.095, 1.26, 0.78],
    ["bell", 0.2, 1.5, 0.7],
  ],
  gate: [
    ["gate", 0, 1, 0.96],
    ["heavy", 0.16, 0.81, 0.58],
  ],
  cue: [["cue", 0, 1, 0.65]],
  denied: [
    ["cue", 0, 0.62, 0.7],
    ["cue", 0.09, 0.51, 0.53],
  ],
  win: [
    ["bell", 0, 1, 1],
    ["bell", 0.135, 1.25, 0.9],
    ["bell", 0.27, 1.5, 0.85],
    ["bell", 0.48, 2, 0.87],
  ],
};

/** @typedef {import("../game/audio/sfx").SfxName} SfxName */
/**
 * @param {{clamp: (value: number, min: number, max: number) => number, isMuted: () => boolean}} options
 */
export function createSurvivalAudio({ clamp, isMuted }) {
  /** @type {Map<string, AudioBuffer>} */
  const clips = new Map();
  /** @type {GainNode | undefined} */
  let trim;

  /** @param {AudioContext} ctx @param {string} name @param {string} url */
  async function loadStep(ctx, name, url) {
    try {
      const response = await fetch(url);
      if (!response.ok) return;
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (ctx === lifecycleAudioContext()) clips.set(name, buffer);
    } catch {
      // Keep the procedural step if the recording cannot be decoded.
      return;
    }
  }

  function getMix() {
    const mix = runningAudioMix();
    if (!mix) return;
    if (trim?.context === mix.context) return trim;
    try {
      const gain = mix.context.createGain();
      gain.gain.value = 0.82;
      gain.connect(mix.sfxGain);
      trim = gain;
      clips.clear();
      for (const [name, url] of Object.entries(wetSnowClips))
        void loadStep(mix.context, name, url);
      return gain;
    } catch {
      return undefined;
    }
  }

  function unlockAudio() {
    if (isMuted() || isAudioMuted()) return;
    unlockAudioContext();
    getMix();
  }

  /** @param {SfxName} cue @param {number} [pitch] */
  function playFeedback(cue, pitch) {
    if (isMuted()) return;
    withSoundEffect((ctx) => {
      const output = getMix();
      if (output) playContextSfx(ctx, output, cue, pitch);
    });
  }

  /** @param {string} name @param {number} [pan] */
  function sound(name, pan = 0) {
    if (isMuted()) return;
    withSoundEffect((audio) => {
      const audioMix = getMix();
      if (!audioMix) return;
      playSound(audio, audioMix, name, pan);
    });
  }

  /** @param {AudioContext} audio @param {GainNode} audioMix @param {string} name @param {number} pan */
  function playSound(audio, audioMix, name, pan) {
    const procedural =
      name === "wood"
        ? "materialWood"
        : name === "hit"
          ? "materialFlesh"
          : name;
    if (isProceduralSound(procedural)) {
      playProceduralCue(audio, audioMix, procedural, { pan });
      return;
    }
    if (name !== "procedural" && Object.hasOwn(survivalSounds, name)) {
      playContextSfx(audio, audioMix, /** @type {SfxName} */ (name));
      return;
    }
    if (name === "bowRelease") {
      playZzfx(audio, audioMix, name);
      return;
    }
    const now = audio.currentTime;
    const copperBreak = name === "copperBreak";
    const cue = copperBreak
      ? "stone"
      : Object.hasOwn(wetSnowClips, name) && !clips.has(name)
        ? "grass"
        : name;
    const notes = cues[cue] ?? [];
    for (const [clip, delay, rate, volume] of notes) {
      const lead = delay === 0 && notes.length > 1;
      const voice = reserveVoice(audio, `${cue}/${clip}/${delay}`);
      if (!voice) {
        if (lead) return;
        continue;
      }
      try {
        let buffer = clips.get(clip);
        if (buffer === undefined) {
          buffer = createSurvivalClip(audio, clip);
          clips.set(clip, buffer);
        }
        const src = audio.createBufferSource();
        const gain = audio.createGain();
        src.buffer = buffer;
        src.playbackRate.value =
          rate *
          (0.974 + (Math.imul(voice.index + 1, 1597334677) >>> 27) * 0.00165);
        gain.gain.value = volume;
        src.connect(gain);
        /** @type {AudioNode} */
        let output = gain;
        if (audio.createStereoPanner && pan !== 0) {
          const panner = audio.createStereoPanner();
          panner.pan.value = clamp(pan, -0.72, 0.72);
          output = gain.connect(panner);
        }
        output.connect(audioMix);
        src.onended = () => {
          voice.release();
          src.disconnect();
          gain.disconnect();
          if (output !== gain) output.disconnect();
        };
        src.start(now + delay);
      } catch {
        voice.release();
        if (lead) return;
      }
    }
    if (copperBreak) playZzfx(audio, audioMix, name);
  }

  /** @param {boolean} muted */
  function setMuted(muted) {
    setAudioMuted(muted);
    if (!muted) unlockAudio();
  }

  return {
    eatReceipt: createEatReceipt(unlockAudio, sound, isMuted),
    unlockAudio,
    sound,
    playFeedback,
    setMuted,
    getContext: lifecycleAudioContext,
    getMix,
  };
}
