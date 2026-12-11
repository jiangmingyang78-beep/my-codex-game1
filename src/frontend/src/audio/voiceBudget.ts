const maxVoices = 12;
const interval = 0.04;
const contexts = new WeakMap<
  AudioContext,
  {
    active: number;
    serial: number;
    last: Map<string, number>;
  }
>();

/** Audio-time accounting shared by both generations of transient ZzFX voices. */
export function reserveVoice(ctx: AudioContext | undefined, name: string) {
  if (ctx?.state !== "running") return;
  let mix = contexts.get(ctx);
  if (!mix) {
    mix = { active: 0, serial: 0, last: new Map() };
    contexts.set(ctx, mix);
  }
  const now = ctx.currentTime;
  if (
    mix.active >= maxVoices ||
    (mix.last.get(name) ?? Number.NEGATIVE_INFINITY) + interval > now
  )
    return;
  mix.active++;
  mix.last.set(name, now);
  const index = mix.serial++;
  return {
    index,
    release: () => {
      mix.active--;
    },
  };
}
