import type { directorVisual } from "@/core/vfxBridge";
import { ATMOSPHERE_PRESETS } from "../atmosphere/atmospherePresets";
import { playProceduralSfx, playSfx } from "./sfx";

/** The pulse cooldown belongs to this scene's soundscape, independent of camera breath. */
export class AtmosphereAudio {
  private soundWait = 0;

  constructor(private readonly play = playProceduralSfx) {}

  direction(mark: NonNullable<ReturnType<typeof directorVisual>>): void {
    this.play(
      mark.kind === "director.cue.twig_snap" ? "twigSnap" : "darkFootstep",
      {
        gain: 0.38 + 0.62 * mark.intensity,
        pan: Math.cos(mark.angle) * 0.75,
      },
    );
  }

  update(sec: number, target: number, pressure: number): void {
    if (this.soundWait > 0) this.soundWait -= sec;
    if (target > 0 && pressure > 0.035 && this.soundWait <= 0) {
      this.play("pressureHeart", { gain: pressure * 0.8 });
      this.play("pressurePine", { gain: pressure * 0.55 });
      this.soundWait = ATMOSPHERE_PRESETS.director.pulseIntervalSec;
    }
  }

  static thunder(): void {
    playSfx("distantThunder");
  }
}
