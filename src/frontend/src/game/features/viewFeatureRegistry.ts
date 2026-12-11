import { simFeatures } from "@/core/features/featureRegistry";
import { GameplayCues } from "@/core/gas/gameplayCues";
import type { GameEvent, RunState } from "@/core/types";
import type Phaser from "phaser";
import type { ReactNode } from "react";
import type { CombatFeelController } from "../feedback/CombatFeelController";
import type { RunSession } from "../session/RunSession";

export interface ViewContext {
  scene: Phaser.Scene;
  session: RunSession;
  combatFeel: CombatFeelController;
  reducedMotion: boolean;
  holdTerrain(): void;
  flushTerrain(): void;
}

type Frame = (
  sec: number,
  timeSec: number,
  deltaMs: number,
  torch: Readonly<{ x: number; y: number }>,
) => void;

export interface ViewFeatureManifest {
  readonly id: string;
  readonly bindings?: Readonly<Record<string, string>>;
  readonly mountPostFX?: (context: ViewContext) => Frame;
  readonly bindCues: (context: ViewContext, cues: GameplayCues) => void;
  readonly beforeTerrain?: (
    context: ViewContext,
    events: readonly GameEvent[],
  ) => void;
  readonly afterOutput?: (context: ViewContext) => void;
  readonly enemyDefeated?: (context: ViewContext, x: number, y: number) => void;
  readonly visual?: (
    state: RunState,
    attribute: string,
    base: number,
  ) => number;
  readonly hudSlot?: () => ReactNode;
  readonly resultSlot?: () => ReactNode;
  readonly dispose: (context: ViewContext) => void;
}

const files = import.meta.glob<ViewFeatureManifest>(
  "../../features/*/view/manifest.{ts,tsx}",
  { eager: true, import: "default" },
);
const available = Object.values(files);
export const viewFeatures = () =>
  available.filter((manifest) => simFeatures.has(manifest.id));

export function featureVisual(
  state: RunState,
  attribute: string,
  base = 0,
): number {
  let value = base;
  for (const manifest of available)
    if (simFeatures.has(manifest.id))
      value = manifest.visual?.(state, attribute, value) ?? value;
  return value;
}

export class FeatureViews {
  private readonly cues = new GameplayCues();
  private readonly manifests = viewFeatures();
  private readonly frames: Frame[] = [];

  constructor(private readonly context: ViewContext) {
    for (const manifest of this.manifests) {
      const frame = manifest.mountPostFX?.(context);
      if (frame) this.frames.push(frame);
      manifest.bindCues(context, this.cues);
    }
  }

  onCue(...args: Parameters<GameplayCues["on"]>): () => void {
    return this.cues.on(...args);
  }

  beforeTerrain(events: readonly GameEvent[]): void {
    for (const manifest of this.manifests)
      manifest.beforeTerrain?.(this.context, events);
  }

  present(events: readonly GameEvent[]): void {
    if (!events.length) return;
    for (const event of events) this.cues.dispatch(event);
    for (const manifest of this.manifests) manifest.afterOutput?.(this.context);
  }

  enemyDefeated(x: number, y: number): void {
    for (const manifest of this.manifests)
      manifest.enemyDefeated?.(this.context, x, y);
  }

  render(
    sec: number,
    timeSec: number,
    deltaMs: number,
    torch: Readonly<{ x: number; y: number }>,
  ): void {
    for (const frame of this.frames) frame(sec, timeSec, deltaMs, torch);
  }

  dispose(): void {
    this.cues.clear();
    for (const manifest of this.manifests) manifest.dispose(this.context);
  }
}
