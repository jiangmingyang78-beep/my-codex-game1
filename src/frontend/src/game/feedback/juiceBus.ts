import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import type { VfxEvent } from "@/core/vfxBridge";
import { RIPOSTE_BURST } from "@/systems/combat/riposteElements";
import type { SfxName, playSfx } from "../audio/sfx";
import type { CombatFeelController } from "./CombatFeelController";
import { FeedbackAudio, burstSounds } from "./FeedbackAudio";
import { FeedbackParticles } from "./FeedbackParticles";
import { COMBAT_FEEL_PRESETS } from "./combatFeelPresets";
import type { Point } from "./springTween";

export class JuiceBus {
  private readonly audio: FeedbackAudio;
  private readonly particles: FeedbackParticles;

  constructor(
    private readonly feel?: Pick<CombatFeelController, "triggerImpact">,
    emitParticles?: (event: VfxEvent) => void,
    playSound?: typeof playSfx,
  ) {
    this.audio = new FeedbackAudio(playSound);
    this.particles = new FeedbackParticles(emitParticles);
  }

  emitRiposteBurst(at?: Point): void {
    this.audio.play(burstSounds.riposte);
    this.feel?.triggerImpact(65, COMBAT_FEEL_PRESETS.shake.kill, 0.035);
    this.particles.guard(at);
  }

  emitPerfectRiposte(
    at: Point | undefined,
    elements: readonly unknown[],
  ): void {
    const { hitstopMs, zoomAmount } = RIPOSTE_BURST;
    this.audio.play(burstSounds.riposte);
    this.feel?.triggerImpact(
      hitstopMs,
      COMBAT_FEEL_PRESETS.shake.kill,
      zoomAmount,
      true,
    );
    if (elements.includes("ice")) {
      this.audio.play(burstSounds.ice);
      this.particles.ice(at);
    }
    if (elements.includes("scorched")) {
      this.audio.play(burstSounds.scorched);
      this.particles.scorched(at);
    }
    if (elements.includes("water")) this.particles.steam(at);
    if (!elements.length) this.particles.guard(at);
  }

  emitHarvestChain(at?: Point, timeMs = performance.now()): void {
    this.audio.harvest(timeMs);
    this.particles.harvest(at, 4);
  }

  emitCampEntered(at: Point): void {
    this.audio.play(burstSounds.camp);
    this.particles.camp(at);
  }

  emitHarvestPickup(comboIndex: number, at: Point): void {
    this.audio.play(burstSounds.harvest, comboIndex);
    this.particles.harvest(at, 2);
  }

  emitFishingBite(at: Point): void {
    this.audio.play(burstSounds.bite);
    this.particles.fishingBite(at);
  }

  emitFishingCatch(at: Point): void {
    this.audio.play(burstSounds.catch);
    this.particles.fishingCatch(at);
  }

  emitBuildCompleted(at: Point): void {
    this.audio.play(burstSounds.build);
    this.particles.build(at);
  }

  /** Compatibility entry for existing callers that supply the sound first. */
  playEventSound(name: SfxName, event: GameEvent): void {
    this.dispatchEvent(event, name);
  }

  dispatchEvent(event: GameEvent, name?: SfxName): void {
    const { x, y } = event;
    const at = x === null || y === null ? undefined : { x, y };
    if (
      event.type === EVT.COMBAT_RIPOSTE_ARMED &&
      Array.isArray(event.payload.elements)
    )
      this.emitPerfectRiposte(at, event.payload.elements);
    else if (
      event.type === EVT.COMBAT_RIPOSTE_STRIKE &&
      event.payload.adventure !== true
    )
      this.emitRiposteBurst(at);
    else if (event.type === EVT.postureBroken) {
      if (name) this.audio.play(name);
      this.particles.postureBreak(at);
    } else if (event.type === EVT.bossStaggered) {
      if (name) this.audio.play(name);
      this.feel?.triggerImpact(
        125,
        COMBAT_FEEL_PRESETS.shake.blast,
        0.05,
        true,
      );
      this.particles.bossStagger(at);
    } else if (event.type === EVT.arenaBlast) {
      if (name) this.audio.play(name);
      this.feel?.triggerImpact(
        75,
        COMBAT_FEEL_PRESETS.shake.blast,
        0.035,
        true,
      );
      this.particles.arenaBlast(at);
    } else if (event.type === EVT.boonSelected) {
      if (name) this.audio.play(name);
      this.particles.boon(at);
    } else if (name === "gather")
      this.audio.harvest(undefined, event.payload.material);
    else if (event.type === EVT.itemPicked && name === "pickup")
      this.emitHarvestChain(at);
    else if (name) this.audio.play(name);
  }
}
