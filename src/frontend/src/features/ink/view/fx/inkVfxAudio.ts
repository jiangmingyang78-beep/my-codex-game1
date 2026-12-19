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
import { InkCameraMotion } from "./inkCameraMotion";
import { reshapeMiracle } from "./inkMiracleState";
import { InkVisuals } from "./inkVisuals";

/** Synchronous cue coordination. Keep sound, impact and terrain calls in event order. */
export class InkVfxAudioController {
  private readonly audio = new InkAudioEngine();
  private readonly motion = new InkCameraMotion();
  private readonly visuals: InkVisuals;
  private wasDashing = false;
  private defeated = false;

  constructor(
    scene: Phaser.Scene,
    private readonly combatFeel: Pick<CombatFeelController, "triggerImpact">,
    onPeakFlush: () => void,
    reducedMotion: boolean,
  ) {
    this.visuals = new InkVisuals(
      scene,
      combatFeel,
      this.motion,
      onPeakFlush,
      reducedMotion,
    );
  }

  // The live view probes also read these layers through inspectInkView.
  get beats() {
    return this.visuals.beats;
  }
  get overlay() {
    return this.visuals.overlay;
  }
  get fluid() {
    return this.visuals.fluid;
  }
  get postFx() {
    return this.visuals.postFx;
  }

  tierShift(ev: GameEvent, state: RunState): void {
    const x = ev.x ?? state.hero.x;
    const y = ev.y ?? state.hero.y;
    const stage = Number(ev.payload.stage) as InkStage;
    if (ev.payload.revert !== true) {
      this.visuals.stage(x, y, state.hero, stage);
      this.audio.playDecreeVacuumAndChime(stage);
    } else {
      this.visuals.revert(x, y);
      this.motion.colorRevert(this.combatFeel);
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
    this.visuals.reshape(x, y, reshapeMiracle(ev.payload, day));
    this.audio.playRewrite(getInkState(state).stage, flip);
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
    this.visuals.rift(x, y);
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
    this.visuals.resonanceVfx.add(event);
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
        if (event.payload.burst) this.visuals.chainBurst(event.x, event.y);
        break;
      case INK_CUE.perfectInvert:
        this.audio.playResonance("invert");
        this.visuals.perfectInvert();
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
    this.visuals.update(state, sys, ink, dash, sec, timeSec, lantern);
  }

  destroy(): void {
    this.visuals.detachEffects();
    this.audio.destroy();
    this.visuals.destroyLayers();
  }
}
