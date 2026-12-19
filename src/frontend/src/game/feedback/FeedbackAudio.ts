import { playSfx } from "../audio/sfx";
import { MAX_HARVEST_PITCH_INDEX } from "../audio/zzfxPresets";
import { createHarvestCombo } from "./harvestCombo";

/** One pitch sequence per feedback stream. Device state stays in audioRuntime. */
export class FeedbackAudio {
  private readonly combo = createHarvestCombo(MAX_HARVEST_PITCH_INDEX);

  constructor(private readonly output: typeof playSfx = playSfx) {}

  play(...args: Parameters<typeof playSfx>): void {
    try {
      this.output(...args);
    } catch (error) {
      // Injected adapters may fail before reaching withSoundEffect.
      console.warn("Combat sound unavailable", args[0], error);
    }
  }

  harvest(timeMs: number): void {
    this.play("harvestPop", this.combo.next(timeMs));
  }
}
