import type { GameEvent, RunState, Systems } from "@/core/types";
import { featureVisual } from "@/game/features/viewFeatureRegistry";
import { VISUAL } from "@/game/features/visualAttributes";
import Phaser from "phaser";
import { CombatCamera } from "./CombatCamera";
import { CombatHudMarkers } from "./CombatHudMarkers";
import { CombatTempo } from "./CombatTempo";
import { FloatingCombatText, type FloatingKind } from "./FloatingCombatText";
import { HeroFlash } from "./HeroFlash";
import { presentCombatFeedback } from "./combatFeedback";
import type { ShakeSpec } from "./combatFeelPresets";

export type { FloatingKind } from "./FloatingCombatText";

export interface CombatFeelOptions {
  reducedMotion?: boolean;
  shakeEnabled?: boolean;
}

export class CombatFeelController {
  private readonly scene: Phaser.Scene;

  private readonly floatingText: FloatingCombatText;
  private readonly markers: CombatHudMarkers;
  private readonly tempo = new CombatTempo();
  private readonly camera: CombatCamera;
  private readonly flash = new HeroFlash();
  private readonly outputs = {
    triggerHitstop: (...args: [ms: number, force?: boolean]) =>
      this.triggerHitstop(...args),
    shake: (spec: ShakeSpec) => this.camera.shake(spec),
    flash: (ms: number, color: number) => this.flash.trigger(ms, color),
    spawnFloatingNumber: (
      x: number,
      y: number,
      text: string,
      kind: FloatingKind,
    ) => this.spawnFloatingNumber(x, y, text, kind),
  };
  private lastHeroX = 0;
  private lastHeroY = 0;
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: CombatFeelOptions = {}) {
    this.scene = scene;
    this.camera = new CombatCamera(
      scene,
      options.reducedMotion ?? false,
      options.shakeEnabled ?? true,
      (state) => featureVisual(state, VISUAL.cameraMatte) > 0,
    );
    this.floatingText = new FloatingCombatText(scene);
    this.markers = new CombatHudMarkers(scene);

    this.scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
  }

  setHeroTarget(target: Phaser.GameObjects.Sprite | null): void {
    this.flash.target = target;
  }

  triggerHitstop(durationMs: number, force = false): void {
    if (!this.destroyed) this.tempo.triggerHitstop(durationMs, force);
  }

  consumeStepDt(dtMs: number): number {
    return this.tempo.consumeStepDt(dtMs);
  }

  setDirectorBreath(amount: number): void {
    this.camera.setBreath(amount);
  }

  get baseCameraZoom(): number {
    return this.camera.baseZoom;
  }

  triggerImpact(
    hitstopMs: number,
    shake: ShakeSpec,
    zoomAmount: number,
    immediate = false,
  ): void {
    if (this.destroyed) return;
    this.triggerHitstop(hitstopMs, true);
    this.camera.impact(shake, zoomAmount, immediate);
  }

  processEvents(events: readonly GameEvent[]): void {
    if (this.destroyed) return;
    presentCombatFeedback(events, this.outputs, this.lastHeroX, this.lastHeroY);
  }

  spawnFloatingNumber(
    x: number,
    y: number,
    text: string,
    kind: FloatingKind,
  ): void {
    if (!this.destroyed) this.floatingText.spawn(x, y, text, kind);
  }

  syncHudOverlays(state: RunState, sys: Systems, timeSec: number) {
    if (this.destroyed) return;
    this.camera.sync(state, sys);
    this.lastHeroX = state.hero.x;
    this.lastHeroY = state.hero.y;

    this.flash.sync();
    return this.markers.sync(state, sys, timeSec);
  }

  private onUpdate(_time: number, delta: number): void {
    if (this.destroyed) return;
    const dt = Math.max(0, delta);
    this.tempo.advance(dt);
    this.flash.update(dt);
    this.camera.update(dt);
    this.floatingText.update(dt);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    this.camera.reset();

    this.floatingText.destroy();
    this.markers.destroy();
    this.flash.target = null;
  }
}
