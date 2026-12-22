import { reserveVoice } from "@/audio/voiceBudget";
import { SAMPLE_RATE, renderVoice } from "@/audio/zzfxVoice";
import { type ZzfxName, harvestPitchIndex, zzfxPreset } from "./zzfxPresets";

export { type ZzfxName, harvestFrequency, isZzfxName } from "./zzfxPresets";

const buffers = new WeakMap<AudioContext, Map<string, AudioBuffer>>();
export {
  runningAudioContext,
  lifecycleAudioContext,
  unlockAudioContext,
} from "@/audio/audioRuntime";

export function playZzfx(
  ctx: AudioContext,
  output: AudioNode,
  name: ZzfxName,
  pitchIndex = 0,
): void {
  const voiceSlot = reserveVoice(ctx, name);
  if (!voiceSlot) return;
  try {
    const pitch = name === "harvestPop" ? harvestPitchIndex(pitchIndex) : 0;
    const key = `${name}:${pitch}`;
    let cache = buffers.get(ctx);
    if (!cache) {
      cache = new Map();
      buffers.set(ctx, cache);
    }
    let buffer = cache.get(key);
    if (!buffer) {
      const voices = zzfxPreset(name, pitch);
      const length = Math.max(
        ...voices.map(
          ({ start = 0, duration }) =>
            Math.round(start * SAMPLE_RATE) + Math.ceil(duration * SAMPLE_RATE),
        ),
      );
      buffer = ctx.createBuffer(1, length, SAMPLE_RATE);
      const samples = buffer.getChannelData(0);
      for (const voice of voices) renderVoice(samples, voice);
      cache.set(key, buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value =
      0.986 + ((Math.imul(voiceSlot.index + 1, 1664525) >>> 12) % 29) / 1000;
    source.connect(output);
    source.start();
    source.onended = () => {
      source.disconnect();
      voiceSlot.release();
    };
  } catch {
    voiceSlot.release();
  }
}
