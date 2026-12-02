const LEVELS = [1, 0.75, 0.5, 0.3] as const;
const SLOW_FRAME_MS = 22;
const FAST_FRAME_MS = 18.5;
const WINDOW_MS = 1000;

export function createAmbientBudget() {
  let level = 0;
  let elapsed = 0;
  let frames = 0;
  let slowWindows = 0;
  let fastWindows = 0;

  function resetSamples() {
    elapsed = frames = slowWindows = fastWindows = 0;
  }

  return {
    resetSamples,
    sample(frameMs: number) {
      if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 250) {
        resetSamples();
        return LEVELS[level];
      }
      elapsed += frameMs;
      frames++;
      if (elapsed < WINDOW_MS) return LEVELS[level];
      const average = elapsed / frames;
      slowWindows = average >= SLOW_FRAME_MS ? slowWindows + 1 : 0;
      fastWindows = average <= FAST_FRAME_MS ? fastWindows + 1 : 0;
      elapsed = frames = 0;
      if (slowWindows >= 2 || fastWindows >= 4) {
        const step = slowWindows >= 2 ? 1 : -1;
        level = Math.max(0, Math.min(LEVELS.length - 1, level + step));
        resetSamples();
      }
      return LEVELS[level];
    },
  };
}
