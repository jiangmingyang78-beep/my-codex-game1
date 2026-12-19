import type { RunState, Systems } from "@/core/types";
import type { InkStage } from "@/features/ink/sim/inkAbilityConfig";
import type { InkWorldState } from "@/features/ink/sim/inkPolarity";
import type Phaser from "phaser";
import type { CombatFeelController } from "../../../../game/feedback/CombatFeelController";
import type { InkWorldPostFX } from "../lighting/InkWorldPostFX";
import { setInkPostFxActive } from "../lighting/inkPostFxLifecycle";
import { inkTuning } from "../lighting/inkTuning";
import { InkBrushSweep } from "./inkBrushSweep";
import type { InkCameraMotion } from "./inkCameraMotion";
import { InkCombatVfx } from "./inkCombatVfx";
import { InkDecreeVfx } from "./inkDecreeVfx";
import { InkFluidBridge } from "./inkFluidBridge";
import { writeInkFrameInputs } from "./inkFrameInputs";
import type { reshapeMiracle } from "./inkMiracleState";
import { InkOverlay } from "./inkOverlay";
import { InkParticles } from "./inkParticles";

const decay = (v: number, dt: number) => (v > dt ? v - dt : 0);

/** Scene-owned visual state, from world particles through the optional WebGL pass. */
export class InkVisuals {
  postFx: InkWorldPostFX | null = null;
  private adaptiveCross = false;
  private readonly preferCross: boolean;
  readonly overlay: InkOverlay;
  private readonly particles: InkParticles;
  readonly fluid: InkFluidBridge;
  readonly beats: InkDecreeVfx;
  private invertFlashSec = 0;
  private perfectInvertFrame = false;
  readonly resonanceVfx: InkCombatVfx;
  private chromaSplitSec = 0;
  private readonly brushSweep = new InkBrushSweep();
  private riftPulseSec = 0;
  private letterboxBoostSec = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    combatFeel: Pick<CombatFeelController, "triggerImpact">,
    private readonly motion: InkCameraMotion,
    private readonly onPeakFlush: () => void,
    private readonly reducedMotion: boolean,
  ) {
    this.resonanceVfx = new InkCombatVfx(scene, reducedMotion);
    this.beats = new InkDecreeVfx(scene, combatFeel);
    this.preferCross =
      reducedMotion ||
      !scene.game.device.os.desktop ||
      (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
    this.overlay = new InkOverlay(scene, reducedMotion);
    this.particles = new InkParticles(scene, reducedMotion);
    this.fluid = new InkFluidBridge(
      scene,
      this.overlay,
      !this.preferCross,
      reducedMotion,
    );
  }

  stage(x: number, y: number, hero: RunState["hero"], stage: InkStage): void {
    this.beats.start(x, y, inkTuning.impactFlashMs, "stage");
    this.fluid.burstStage(x, y);
    this.particles.absorb(hero.x, hero.y, stage);
  }

  revert(x: number, y: number): void {
    this.beats.triggerRevert(x, y);
    this.chromaSplitSec = 0.25;
  }

  reshape(
    x: number,
    y: number,
    miracle: ReturnType<typeof reshapeMiracle>,
  ): void {
    this.beats.start(
      x,
      y,
      inkTuning.impactFlashMs * (50 / 48),
      "reshape",
      miracle,
    );
    this.fluid.burstReshape(x, y);
    this.invertFlashSec = 0.12;
    this.brushSweep.start();
    this.letterboxBoostSec = 0.65;
  }

  rift(x: number, y: number): void {
    this.beats.start(x, y, inkTuning.impactFlashMs * 0.875, "rift");
    this.fluid.burstRift(x, y);
    this.riftPulseSec = 0.45;
  }

  chainBurst(x: number, y: number): void {
    // A revert would cancel the pending reshape strike.
    if (!this.brushSweep.active) this.beats.triggerRevert(x, y);
  }

  perfectInvert(): void {
    this.perfectInvertFrame = !this.reducedMotion;
  }

  update(
    state: RunState,
    sys: Systems,
    ink: InkWorldState,
    dash: boolean,
    sec: number,
    timeSec: number,
    lantern: Readonly<{ x: number; y: number }>,
  ): void {
    this.resonanceVfx.update(sec);
    this.beats.advance(sec, this.reducedMotion);
    this.beats.drawGesture(sec, this.reducedMotion);
    this.beats.miracle.advance(sec);
    this.invertFlashSec = decay(this.invertFlashSec, sec);
    this.chromaSplitSec = decay(this.chromaSplitSec, sec);
    this.riftPulseSec = decay(this.riftPulseSec, sec);
    this.letterboxBoostSec = decay(this.letterboxBoostSec, sec);

    this.motion.advanceMatte(
      ink.stage === 4 || this.letterboxBoostSec > 0,
      sec,
    );
    this.brushSweep.update(sec, this.overlay, this.onPeakFlush);
    const radius = this.overlay.update(
      state,
      sys,
      ink,
      timeSec,
      this.brushSweep.active,
    );
    this.particles.update(state, ink.stage, sec);
    const fps = this.scene.game.loop.actualFps;
    const tier = this.fluid.updateQuality(fps, state, sys, sec);

    const active =
      ink.stage > 0 ||
      this.fluid.backlash.active ||
      this.beats.isActive ||
      this.beats.miracle.active ||
      this.invertFlashSec > 0 ||
      this.chromaSplitSec > 0 ||
      this.motion.letterbox > 0.01;
    if (!active) {
      this.fluid.reset(this.postFx);
      if (this.postFx) this.postFx = setInkPostFxActive(this.scene, false);
      this.motion.reset();
      return;
    }
    this.postFx ??= setInkPostFxActive(this.scene, true);
    if (!this.postFx) {
      if (this.perfectInvertFrame) this.motion.flashInvert(this.scene);
      this.perfectInvertFrame = false;
      return;
    }

    const u = this.postFx.inputs;
    const { x, y } = state.hero;
    const speed = this.motion.updateHero(u, x, y, sec);
    if (fps < 45) this.adaptiveCross = true;
    else if (fps > 55) this.adaptiveCross = false;
    u.lowQuality = this.preferCross || this.adaptiveCross;
    u.stage = ink.stage;
    u.prevStage = ink.prevStage;
    this.beats.writeInputs(u);
    this.beats.miracle.sync(
      u,
      sec,
      ink.stage,
      state.weather.weatherId,
      tier,
      this.reducedMotion,
      lantern,
      state.hero.light > 0,
    );
    u.invertFlash = this.perfectInvertFrame ? -1 : this.invertFlashSec / 0.12;
    this.perfectInvertFrame = false;
    u.chromaSplit = this.chromaSplitSec / 0.25;
    u.riftIntensity = this.riftPulseSec / 0.45;
    writeInkFrameInputs(
      u,
      ink,
      radius,
      dash || this.brushSweep.active,
      timeSec,
      this.reducedMotion ? +(ink.stage === 4) : this.motion.letterbox,
    );
    this.fluid.syncActive(this.postFx, state, sys, x, y, speed, dash, sec);
  }

  detachEffects(): void {
    this.resonanceVfx.destroy();
    this.beats.destroy();
    this.fluid.destroy(this.postFx);
    if (this.postFx) setInkPostFxActive(this.scene, false);
  }

  destroyLayers(): void {
    this.particles.destroy();
    this.overlay.destroy();
  }
}
