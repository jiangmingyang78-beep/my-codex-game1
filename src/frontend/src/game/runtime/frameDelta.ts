export const devFrame = { paused: false, stepping: false };

/** Clamp exceptional stalls only; ordinary frame timing and combat rules stay intact. */
export function safeFrameDelta(deltaMs: number): number {
  return Number.isFinite(deltaMs) ? Math.max(0, Math.min(deltaMs, 50)) : 0;
}
