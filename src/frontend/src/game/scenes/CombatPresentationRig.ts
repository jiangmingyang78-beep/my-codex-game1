import type { GameEvent, RunState, Systems } from "@/core/types";
import type { VfxEvent } from "@/core/vfxBridge";
import type Phaser from "phaser";
import { CombatMotionVfxLayer } from "../atmosphere/CombatMotionVfxLayer";
import { IceImpactLayer } from "../atmosphere/IceImpactLayer";
import { CombatFeelController } from "../feedback/CombatFeelController";
import { TelegraphLayer } from "../feedback/TelegraphLayer";
import { JuiceBus } from "../feedback/juiceBus";

/** Owns the combat presentation stages in the scene's frame sequence. */
export class CombatPresentationRig {
  private telegraphLayer!: TelegraphLayer;
  private combatMotion!: CombatMotionVfxLayer;
  private iceImpacts!: IceImpactLayer;
  private combatFeel!: CombatFeelController;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
    private readonly eternal: boolean,
    private readonly onCleanup: (cleanup: () => void) => void,
  ) {}

  createTelegraph(): void {
    const telegraph = new TelegraphLayer(this.scene, {
      windupTimerMode: "remaining",
      iceRamLane: !this.eternal,
    });
    this.telegraphLayer = telegraph;
    this.onCleanup(() => telegraph.destroy());
  }

  createMotionEffects(): {
    combatMotion: CombatMotionVfxLayer;
    iceImpacts: IceImpactLayer;
  } {
    const { scene, reducedMotion } = this;
    const combatMotion = new CombatMotionVfxLayer(scene, {
      reducedMotion,
      highlightSlashes: !this.eternal,
    });
    this.combatMotion = combatMotion;
    this.onCleanup(() => combatMotion.destroy());
    const iceImpacts = new IceImpactLayer(scene, reducedMotion);
    this.iceImpacts = iceImpacts;
    this.onCleanup(() => iceImpacts.destroy());
    return { combatMotion, iceImpacts };
  }

  createFeel(hero: Phaser.GameObjects.Sprite): CombatFeelController {
    const combatFeel = new CombatFeelController(this.scene, {
      reducedMotion: this.reducedMotion,
    });
    this.combatFeel = combatFeel;
    this.onCleanup(() => combatFeel.destroy());
    combatFeel.setHeroTarget(hero);
    return combatFeel;
  }

  createJuice(emitParticles: (event: VfxEvent) => void): JuiceBus {
    return new JuiceBus(this.combatFeel, emitParticles);
  }

  processEvents(events: readonly GameEvent[]): void {
    this.combatFeel.processEvents(events);
  }

  syncRiposteAura(state: RunState, timeSec: number): void {
    this.combatMotion.syncRiposteAura(state, timeSec);
  }

  syncDashAfterimage(
    state: RunState,
    hero: Phaser.GameObjects.Sprite | null,
    deltaMs: number,
  ): void {
    this.combatMotion.syncDashAfterimage(state, hero, deltaMs);
  }

  syncTelegraphs(state: RunState, sys: Systems, timeSec: number): void {
    this.telegraphLayer.syncFromState(state, sys, timeSec);
  }

  updateIceImpacts(sec: number): void {
    this.iceImpacts.update(sec);
  }

  syncHudOverlays(state: RunState, sys: Systems, timeSec: number) {
    return this.combatFeel.syncHudOverlays(state, sys, timeSec);
  }
}
