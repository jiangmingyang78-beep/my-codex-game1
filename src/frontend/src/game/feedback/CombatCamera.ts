import { allowCameraShake, getPlayerFeedback } from "@/core/playerFeedback";
import type { RunState, Systems } from "@/core/types";
import { featureVisual } from "@/game/features/viewFeatureRegistry";
import { VISUAL } from "@/game/features/visualAttributes";
import type Phaser from "phaser";
import { CameraComposition } from "../world/cameraComposition";
import { CameraZoomPulse } from "../world/cameraRig";
import type { ShakeSpec } from "./combatFeelPresets";

/** Scene camera effects only. The fitted zoom remains available to input and culling. */
export class CombatCamera {
  private readonly pulse: CameraZoomPulse;
  private readonly composition = new CameraComposition();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
    private readonly shakeEnabled: boolean,
  ) {
    this.pulse = new CameraZoomPulse(scene.cameras.main);
  }

  private canShake(): boolean {
    return (
      this.shakeEnabled &&
      allowCameraShake(getPlayerFeedback(), this.reducedMotion)
    );
  }

  shake(spec: ShakeSpec, force = false): void {
    if (this.canShake())
      this.scene.cameras.main?.shake(spec.durationMs, spec.intensity, force);
  }

  impact(spec: ShakeSpec, zoomAmount: number, immediate: boolean): void {
    if (this.reducedMotion) return;
    this.shake(spec, immediate);
    if (zoomAmount > 0) this.pulse.trigger(zoomAmount, immediate);
  }

  setBreath(amount: number): void {
    this.pulse.setBreath(this.canShake() ? amount : 0);
  }

  get baseZoom(): number {
    return this.pulse.baseZoom;
  }

  sync(state: RunState, sys: Systems): void {
    if (this.reducedMotion) return;
    this.composition.update(
      this.scene.cameras.main,
      state,
      sys,
      this.scene.game.loop.delta,
    );
    this.pulse.setInkStageFour(featureVisual(state, VISUAL.cameraMatte) > 0);
  }

  update(dt: number): void {
    this.pulse.update(dt);
  }

  reset(): void {
    this.pulse.reset();
  }
}
