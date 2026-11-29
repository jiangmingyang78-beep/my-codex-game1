// Bump this when a development save should start a fresh playtest generation.
const PLAYTEST_SAVE_GENERATION = 1;

export const playtestSaveGeneration =
  import.meta.env.DEV && !import.meta.env.SSR ? PLAYTEST_SAVE_GENERATION : null;

export function scopedSaveKey(key: string): string {
  return playtestSaveGeneration === null
    ? key
    : `emberwood-playtest:v${playtestSaveGeneration}:${key}`;
}
