const BLIZZARD_ENTRY_SEC = 2;
export function createBlizzardFog(target: number) {
  let displayed: number | undefined;
  let from = 0;
  let elapsed = BLIZZARD_ENTRY_SEC;
  let blizzard = false;
  return {
    sample(baseline: number, nextBlizzard: boolean, dt: number): number {
      if (nextBlizzard && !blizzard && displayed !== undefined) {
        from = displayed;
        elapsed = 0;
      }
      blizzard = nextBlizzard;
      if (!blizzard) displayed = baseline;
      else {
        elapsed = Math.min(BLIZZARD_ENTRY_SEC, elapsed + Math.max(0, dt));
        const mix = elapsed / BLIZZARD_ENTRY_SEC;
        displayed = from + (target - from) * (mix * mix * (3 - 2 * mix));
      }
      return displayed;
    },
    reset(): void {
      displayed = undefined;
      elapsed = BLIZZARD_ENTRY_SEC;
      blizzard = false;
    },
  };
}
