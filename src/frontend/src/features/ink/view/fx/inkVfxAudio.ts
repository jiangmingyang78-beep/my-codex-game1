import { phaseAt } from "@/core/clock";
import type { GameEvent, RunState, Systems } from "@/core/types";
import type { inkCombatVfx, inkGestureVisual } from "@/core/vfxBridge";
import type { InkStage } from "@/features/ink/sim/inkAbilityConfig";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { isHeroDashActive } from "@/systems/movement";
import type Phaser from "phaser";
import type { CombatFeelController } from "../../../../game/feedback/CombatFeelController";
import type { InkWorldPostFX } from "../lighting/InkWorldPostFX";
import { setInkPostFxActive } from "../lighting/inkPostFxLifecycle";
import { inkTuning } from "../lighting/inkTuning";
import { InkAudioEngine } from "./inkAudio";
import { InkBrushSweep } from "./inkBrushSweep";
import { InkCameraMotion } from "./inkCameraMotion";
import { InkCombatVfx } from "./inkCombatVfx";
import { InkDecreeVfx } from "./inkDecreeVfx";
import { InkFluidBridge } from "./inkFluidBridge";
import { writeInkFrameInputs } from "./inkFrameInputs";
import { reshapeMiracle } from "./inkMiracleState";
import { InkOverlay } from "./inkOverlay";
import { InkParticles } from "./inkParticles";

const decay = (v: number, dt: number) => (v > dt ? v - dt : 0);

/** Bridges Ink PostFX uniforms, 3-beat bursts, overlay camera, scar borders & audio. */
export class InkVfxAudioController {
  private postFx: InkWorldPostFX | null = null;
  private readonly motion = new InkCameraMotion();
  private adaptiveCross = false;
  private readonly preferCross: boolean;
  private readonly overlay: InkOverlay;
  private readonly audio = new InkAudioEngine();
  private readonly particles: InkParticles;
  private readonly fluid: InkFluidBridge;
  private readonly beats: InkDecreeVfx;
  private wasDashing = false;
  private defeated = false;
  private invertFlashSec = 0;
  private perfectInvertFrame = false;
  private readonly resonanceVfx: InkCombatVfx;
  private chromaSplitSec = 0;
  private readonly brushSweep = new InkBrushSweep();
  private riftPulseSec = 0;
  private letterboxBoostSec = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly combatFeel: CombatFeelController,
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

  tierShift(ev: GameEvent, state: RunState): void {
    const x = ev.x ?? state.hero.x;
    const y = ev.y ?? state.hero.y;
    const stage = Number(ev.payload.stage) as InkStage;
    if (ev.payload.revert !== true) {
      this.beats.start(x, y, inkTuning.impactFlashMs, "stage");
      this.fluid.burstStage(x, y);
      this.particles.absorb(state.hero.x, state.hero.y, stage);
      this.audio.playDecreeVacuumAndChime(stage);
    } else {
      this.beats.triggerRevert(x, y);
      this.chromaSplitSec = 0.25;
      this.combatFeel.triggerImpact(
        35,
        { durationMs: 140, intensity: 0.005 },
        0.015,
      );
      this.audio.playColorBacklash();
    }
  }

  stamp(ev: GameEvent): void {
    this.fluid.markRadianceDirty();
    this.audio.playSealStamp(ev.payload.active === true);
  }

  rewrite(ev: GameEvent, state: RunState, sys: Systems, flip: boolean): void {
    const x = ev.x ?? state.hero.x;
    const y = ev.y ?? state.hero.y;
    const day = phaseAt(state.elapsedSec, sys.data.balance) === "day";
    this.beats.start(
      x,
      y,
      inkTuning.impactFlashMs * (50 / 48),
      "reshape",
      reshapeMiracle(ev.payload, day),
    );
    this.fluid.burstReshape(x, y);
    this.invertFlashSec = 0.12;
    this.brushSweep.start();
    this.letterboxBoostSec = 0.65;
    if (flip) this.audio.playYinYang();
    else this.audio.playBrushSweep();
    this.audio.playDecreeVacuumAndChime(getInkState(state).stage, true);
    const scars = ev.payload.scarTiles as
      | { tx: number; ty: number }[]
      | undefined;
    if (scars?.length) this.overlay.drawScarTiles(scars, sys.world.tileSize);
  }

  gesture(visual: NonNullable<ReturnType<typeof inkGestureVisual>>): void {
    this.beats.gesture(visual);
    if (visual.gesture === "slash") this.audio.playBrushSweep("slash");
    else if (visual.gesture === "seal") {
      this.fluid.markRadianceDirty();
      this.audio.playSealStamp(true);
    }
  }

  rift(ev: GameEvent, state: RunState): void {
    const x = ev.x ?? state.hero.x;
    const y = ev.y ?? state.hero.y;
    this.beats.start(x, y, inkTuning.impactFlashMs * 0.875, "rift");
    this.fluid.burstRift(x, y);
    this.riftPulseSec = 0.45;
    this.audio.playRiftTear();
  }

  backlash(ev: GameEvent, state: RunState): void {
    if (Number(ev.payload.damage) >= 2)
      this.beats.miracle.burst(
        "backlash",
        ev.x ?? state.hero.x,
        ev.y ?? state.hero.y,
      );
  }

  swing(state: RunState): void {
    if (getInkState(state).stage > 0) this.audio.playBrushSweep("slash");
  }

  stance(ev: GameEvent, state: RunState): void {
    if (getInkState(state).stage > 0)
      this.audio.playSealStamp(ev.payload.stance === "flare");
  }

  resonance(
    event: NonNullable<ReturnType<typeof inkCombatVfx>>,
    count: number,
  ): void {
    this.resonanceVfx.add(event);
    switch (event.cue) {
      case "ink.cue.absorb":
        if (!event.payload.perfect) this.audio.playResonance("absorb", count);
        break;
      case "ink.cue.polarity_break":
        this.motion.polarityBreak(this.combatFeel);
        this.audio.playResonance("break", count);
        break;
      case "ink.cue.tri_chain":
        this.audio.playResonance(
          "chain",
          event.payload.burst ? 3 : Number(event.payload.count),
        );
        if (event.payload.burst && !this.brushSweep.active)
          this.beats.triggerRevert(event.x, event.y);
        break;
      case "ink.cue.perfect_invert":
        this.audio.playResonance("invert");
        this.perfectInvertFrame = !this.reducedMotion;
        break;
    }
  }

  queueDefeat(): void {
    this.defeated = true;
  }

  finishOutput(): void {
    if (this.defeated) this.audio.playDefeat();
    this.defeated = false;
  }

  emitDeathSmoke(x: number, y: number): boolean {
    return this.postFx !== null && this.fluid.burstDefeat(x, y);
  }

  update(
    state: RunState,
    sys: Systems,
    sec: number,
    timeSec: number,
    lantern: Readonly<{ x: number; y: number }> = state.hero,
  ): void {
    const ink = getInkState(state);
    this.audio.syncStage(ink.stage);
    const dash = isHeroDashActive(state);
    if (ink.stage > 0 && dash && !this.wasDashing)
      this.audio.playBrushSweep("dash");
    this.wasDashing = dash;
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
      if (this.perfectInvertFrame)
        this.scene.cameras.main.flash(16, 236, 232, 219, true);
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

  destroy(): void {
    this.resonanceVfx.destroy();
    this.beats.destroy();
    this.fluid.destroy(this.postFx);
    if (this.postFx) setInkPostFxActive(this.scene, false);
    this.audio.destroy();
    this.particles.destroy();
    this.overlay.destroy();
  }
}
