const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function inkBacklashStrength(
  capLossRatio: number,
  erosion: number,
  backlash: number,
): number {
  const cap = clamp01(capLossRatio * 1.8);
  const shock = Math.max(clamp01(erosion) * 0.56, clamp01(backlash) * 0.72);
  return 1 - (1 - cap) * (1 - shock);
}

export function inkBacklashRates(
  strength: number,
  out: { feed: number; kill: number },
): void {
  const p = clamp01(strength);
  out.feed = 0.029 + 0.014 * p;
  out.kill = 0.062 - 0.005 * p;
}
