import type Phaser from "phaser";
import type { CombatFeelController } from "../../../../game/feedback/CombatFeelController";
import { InkBeatState } from "./inkBeatState";
import { InkMiracleState, type reshapeMiracle } from "./inkMiracleState";
import { INK_CHIME_PRELUDE_SEC } from "./inkPhysicalSynth";

/** Align the first flash and camera hit with the scheduled bronze strike. */
export class InkDecreeVfx extends InkBeatState {
  private strike?: Phaser.Time.TimerEvent;
  readonly miracle = new InkMiracleState();

  constructor(
    private readonly clock: Phaser.Time.Clock,
    private readonly combat: CombatFeelController,
  ) {
    super();
  }

  start(
    x: number,
    y: number,
    flashMs: number,
    kind: "stage" | "reshape" | "rift",
    manifestation?: ReturnType<typeof reshapeMiracle>,
  ): void {
    this.destroy();
    const reshape = kind === "reshape";
    const strike = () => {
      this.strike = undefined;
      this.combat.triggerImpact(
        50,
        {
          durationMs: reshape ? 180 : 150,
          intensity: reshape ? 0.0075 : 0.006,
        },
        reshape ? 0.045 : 0.04,
        true,
      );
      this.triggerDecree(x, y, flashMs);
      const burst = kind === "rift" ? "rift" : manifestation;
      if (burst) this.miracle.burst(burst, x, y);
    };
    if (kind === "rift") {
      strike();
      return;
    }
    this.prepareDecree(x, y);
    this.strike = this.clock.delayedCall(INK_CHIME_PRELUDE_SEC * 1000, strike);
  }

  triggerRevert(x: number, y: number): void {
    this.destroy();
    super.triggerRevert(x, y);
  }

  destroy(): void {
    this.strike?.remove(false);
    this.strike = undefined;
  }
}
