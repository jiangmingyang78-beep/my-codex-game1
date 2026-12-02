const ENTRY_SEC = 2;

/** A render clock for the edge fog. The simulation keeps its own weather blend. */
export function createBlizzardFog(target: number) {
  let displayed: number | undefined;
  let from = 0;
  let elapsed = ENTRY_SEC;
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
        elapsed = Math.min(ENTRY_SEC, elapsed + Math.max(0, dt));
        const mix = elapsed / ENTRY_SEC;
        const eased = mix * mix * (3 - 2 * mix);
        displayed = from + (target - from) * eased;
      }
      return displayed;
    },
    reset(): void {
      displayed = undefined;
      elapsed = ENTRY_SEC;
      blizzard = false;
    },
  };
}
