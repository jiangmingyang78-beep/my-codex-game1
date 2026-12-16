import {
  type DirectorDirective,
  directorDirective,
} from "@/core/tensionDirector";
import type { RunState } from "@/core/types";
import { DIRECTOR_CUES, directorVisual } from "@/core/vfxBridge";
import type Phaser from "phaser";
import { playProceduralSfx } from "../audio/sfx";
import type { FeatureViews } from "../features/viewFeatureRegistry";
import { RENDER_DEPTH } from "../renderDepth";
import { ATMOSPHERE_PRESETS } from "./atmospherePresets";

const rules = ATMOSPHERE_PRESETS.director;

export class DirectorAtmosphere {
  private readonly graph: Phaser.GameObjects.Graphics;
  private readonly arcs = Array.from({ length: rules.arcPoolSize }, () => ({
    age: rules.arcSec,
    angle: 0,
    intensity: 0,
    color: 0,
  }));
  private next = 0;
  private pressure = 0;
  private soundWait = 0;
  private wasVisible = false;

  constructor(scene: Phaser.Scene, views: FeatureViews) {
    this.graph = scene.add.graphics().setDepth(RENDER_DEPTH.torchEmbers + 0.05);
    for (const cue of DIRECTOR_CUES)
      views.onCue(cue, (event) => {
        const mark = directorVisual(event);
        if (!mark) return;
        const twig = mark.kind === "director.cue.twig_snap";
        const arc = this.arcs[this.next];
        this.next = (this.next + 1) % this.arcs.length;
        arc.age = 0;
        arc.angle = mark.angle;
        arc.intensity = mark.intensity;
        arc.color = twig ? rules.frostColor : rules.paperColor;
        playProceduralSfx(twig ? "twigSnap" : "darkFootstep", {
          gain: 0.38 + 0.62 * mark.intensity,
          pan: Math.cos(mark.angle) * 0.75,
        });
      });
  }

  update(
    state: RunState,
    radius: number,
    sec: number,
    time: number,
    active: boolean,
  ): number {
    const directive = directorDirective(state);
    const target = active ? peakUrgency(directive) : 0;
    if (target !== this.pressure)
      this.pressure += (target - this.pressure) * (1 - Math.exp(-3 * sec));
    if (this.pressure < 0.0001 && !target) this.pressure = 0;
    if (this.soundWait > 0) this.soundWait -= sec;
    if (target > 0 && this.pressure > 0.035 && this.soundWait <= 0) {
      playProceduralSfx("pressureHeart", { gain: this.pressure * 0.8 });
      playProceduralSfx("pressurePine", { gain: this.pressure * 0.55 });
      this.soundWait = rules.pulseIntervalSec;
    }
    this.draw(state, radius, sec);
    return (
      this.pressure *
      Math.sin(time * 2 * Math.PI * rules.breathHz) *
      rules.breathZoom
    );
  }

  private draw(state: RunState, radius: number, sec: number): void {
    if (this.wasVisible) this.graph.clear();
    this.wasVisible = false;
    const { x, y } = state.hero;
    for (const arc of this.arcs) {
      if (arc.age >= rules.arcSec) continue;
      arc.age += sec;
      if (arc.age >= rules.arcSec || radius < 1) continue;
      this.wasVisible = true;
      const fade = 1 - arc.age / rules.arcSec;
      const half = 0.12 + 0.18 * arc.intensity;
      this.graph.lineStyle(
        1.5,
        arc.color,
        fade * Math.min(0.72, arc.intensity),
      );
      this.graph.beginPath();
      this.graph.arc(x, y, radius * 0.93, arc.angle - half, arc.angle + half);
      this.graph.strokePath();
    }
  }

  destroy(): void {
    this.graph.destroy();
  }
}

export function peakUrgency(directive: DirectorDirective): number {
  return directive.phase === "peak"
    ? directive.atmosphereIntensity * directive.torchPulseUrgency
    : 0;
}
