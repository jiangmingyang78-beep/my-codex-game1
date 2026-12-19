import { phaseAt } from "@/core/clock";
import type { GameEvent, RunState, Systems } from "@/core/types";
import type { inkCombatVfx, inkGestureVisual } from "@/core/vfxBridge";
import type { InkStage } from "@/features/ink/sim/inkAbilityConfig";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { isHeroDashActive } from "@/systems/movement";
import type Phaser from "phaser";
import type { CombatFeelController } from "../../../../game/feedback/CombatFeelController";
import { INK_CUE } from "../../sim/inkCues";
import { InkAudioEngine } from "./inkAudio";
import { InkBrushSweep } from "./inkBrushSweep";
import { InkCameraMotion } from "./inkCameraMotion";
import { InkDecreeSequence } from "./inkDecreeSequence";
import { InkDecreeVfx } from "./inkDecreeVfx";
import { reshapeMiracle } from "./inkMiracleState";
import { InkVisuals } from "./inkVisuals";

/** Synchronous cue coordination. Keep sound, impact and terrain calls in event order. */
export class InkVfxAudioController {
  private readonly audio = new InkAudioEngine();
  private readonly motion = new InkCameraMotion();
  private readonly visuals?: InkVisuals;
  private readonly sequence: InkDecreeSequence;
  private readonly brushSweep = new InkBrushSweep();
  private wasDashing = false;
  private defeated = false;

  constructor(
    scene: Phaser.Scene,
    private readonly combatFeel: Pick<CombatFeelController, "triggerImpact">,
    private readonly onPeakFlush: () => void,
    reducedMotion: boolean,
    { visuals = true } = {},
  ) {
    if (visuals) {
      this.visuals = new InkVisuals(
        scene,
        () => new InkDecreeVfx(scene, combatFeel),
        this.motion,
        reducedMotion,
      );
    }
    // A scene without a drawing layer still schedules the same camera and combat impact.
    this.sequence =
      this.beats?.sequence ?? new InkDecreeSequence(scene.time, combatFeel);
  }

  // The live view probes also read these layers through inspectInkView.
  get beats() {
    return this.visuals?.beats;
  }
  get overlay() {
    return this.visuals?.overlay;
  }
  get fluid() {
    return this.visuals?.fluid;
  }
  get postFx() {
    return this.visuals?.postFx ?? null;
  }

  tierShift(ev: GameEvent, state: RunState): void {
    const x = ev.x ?? state.hero.x;
    const y = ev.y ?? state.hero.y;
    const stage = Number(ev.payload.stage) as InkStage;
    if (ev.payload.revert !== true) {
      this.sequence.cue("stage", x, y);
      this.visuals?.stage(x, y, state.hero, stage);
      this.audio.playDecreeVacuumAndChime(stage);
    } else {
      if (this.visuals) this.visuals.revert(x, y);
      else this.sequence.cancel();
      this.motion.colorRevert(this.combatFeel);
      this.audio.playColorBacklash();
    }
  }

  stamp(ev: GameEvent): void {
    this.fluid?.markRadianceDirty();
    this.audio.playSealStamp(ev.payload.active === true);
  }

  rewrite(ev: GameEvent, state: RunState, sys: Systems, flip: boolean): void {
    const x = ev.x ?? state.hero.x;
    const y = ev.y ?? state.hero.y;
    const day = phaseAt(state.elapsedSec, sys.data.balance) === "day";
    this.sequence.cue("reshape", x, y, reshapeMiracle(ev.payload, day));
    this.visuals?.reshape(x, y);
    this.brushSweep.start();
    this.audio.playRewrite(getInkState(state).stage, flip);
    this.visuals?.drawScars(ev.payload, sys.world.tileSize);
  }

  gesture(visual: NonNullable<ReturnType<typeof inkGestureVisual>>): void {
    this.visuals?.gesture(visual);
    this.audio.playGesture(visual.gesture);
  }

  rift(ev: GameEvent, state: RunState): void {
    const x = ev.x ?? state.hero.x;
    const y = ev.y ?? state.hero.y;
    this.sequence.cue("rift", x, y);
    this.visuals?.rift(x, y);
    this.audio.playRiftTear();
  }

  backlash(ev: GameEvent, state: RunState): void {
    if (Number(ev.payload.damage) >= 2)
      this.beats?.miracle.burst(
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
    this.visuals?.resonanceVfx.add(event);
    switch (event.cue) {
      case INK_CUE.absorb:
        if (!event.payload.perfect) this.audio.playResonance("absorb", count);
        break;
      case INK_CUE.polarityBreak:
        this.motion.polarityBreak(this.combatFeel);
        this.audio.playResonance("break", count);
        break;
      case INK_CUE.triChain:
        this.audio.playResonance(
          "chain",
          event.payload.burst ? 3 : Number(event.payload.count),
        );
        // The active sweep protects the pending reshape strike from cancellation.
        if (event.payload.burst && !this.brushSweep.active) {
          if (this.beats) this.beats.triggerRevert(event.x, event.y);
          else this.sequence.cancel();
        }
        break;
      case INK_CUE.perfectInvert:
        this.audio.playResonance("invert");
        this.visuals?.perfectInvert();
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
    // Suppress the manifest's fallback emitter when the entire effect is disabled.
    return this.visuals?.emitDeathSmoke(x, y) ?? true;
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
    this.visuals?.advance(ink.stage, sec);
    this.brushSweep.update(sec, this.overlay, this.onPeakFlush);
    this.visuals?.update(
      state,
      sys,
      ink,
      dash,
      this.brushSweep.active,
      sec,
      timeSec,
      lantern,
    );
  }

  destroy(): void {
    if (this.visuals) this.visuals.detachEffects();
    else this.sequence.cancel();
    this.audio.destroy();
    this.visuals?.destroyLayers();
  }
}
