import { type SfxName, playSfx } from "../audio/sfx";
import { MAX_HARVEST_PITCH_INDEX } from "../audio/zzfxPresets";
import { createHarvestCombo } from "./harvestCombo";

export const burstSounds = {
  riposte: "riposteClang",
  ice: "iceShatter",
  scorched: "torchFlare",
  camp: "campChord",
  harvest: "harvestPop",
  bite: "fishingSplash",
  catch: "fishingCatch",
  build: "buildBounce",
} as const satisfies Record<string, SfxName>;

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

  harvest(timeMs?: number, material?: unknown): void {
    if (material === "wood") this.play("materialWood");
    this.play(
      burstSounds.harvest,
      this.combo.next(timeMs ?? performance.now()),
    );
  }
}
