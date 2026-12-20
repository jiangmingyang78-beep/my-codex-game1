import type { CombatFeelController } from "@/game/feedback/CombatFeelController";
import type Phaser from "phaser";
import { inkTuning } from "../lighting/inkTuning";
import type { InkBeatState } from "./inkBeatState";
import { InkCameraMotion } from "./inkCameraMotion";
import { INK_CHIME_PRELUDE_SEC } from "./inkFeedbackTiming";
import type { InkMiracleState, reshapeMiracle } from "./inkMiracleState";

const flashScale = { stage: 1, reshape: 50 / 48, rift: 0.875 } as const;
type DecreeKind = keyof typeof flashScale;

type DecreeVisuals = Pick<InkBeatState, "prepareDecree" | "triggerDecree"> & {
  readonly miracle: Pick<InkMiracleState, "burst">;
};

/** The scene clock schedules one pending strike regardless of audio availability. */
export class InkDecreeSequence {
  private pending?: Phaser.Time.TimerEvent;

  constructor(
    private readonly clock: Pick<Phaser.Time.Clock, "delayedCall">,
    private readonly combat: Pick<CombatFeelController, "triggerImpact">,
    private readonly visuals?: DecreeVisuals,
  ) {}

  cue(
    kind: DecreeKind,
    x: number,
    y: number,
    manifestation?: ReturnType<typeof reshapeMiracle>,
  ): void {
    this.start(
      x,
      y,
      inkTuning.impactFlashMs * flashScale[kind],
      kind,
      manifestation,
    );
  }

  start(
    x: number,
    y: number,
    flashMs: number,
    kind: DecreeKind,
    manifestation?: ReturnType<typeof reshapeMiracle>,
  ): void {
    this.cancel();
    const strike = () => {
      this.pending = undefined;
      InkCameraMotion.decreeImpact(this.combat, kind === "reshape");
      this.visuals?.triggerDecree(x, y, flashMs);
      const burst = kind === "rift" ? "rift" : manifestation;
      if (burst) this.visuals?.miracle.burst(burst, x, y);
    };
    if (kind === "rift") {
      strike();
      return;
    }
    this.visuals?.prepareDecree(x, y);
    this.pending = this.clock.delayedCall(INK_CHIME_PRELUDE_SEC * 1000, strike);
  }

  cancel(): void {
    this.pending?.remove(false);
    this.pending = undefined;
  }
}
