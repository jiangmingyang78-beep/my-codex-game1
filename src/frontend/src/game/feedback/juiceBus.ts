import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import type { VfxEvent } from "@/core/vfxBridge";
import { RIPOSTE_BURST } from "@/systems/combat/riposteElements";
import { type SfxName, playSfx } from "../audio/sfx";
import { MAX_HARVEST_PITCH_INDEX } from "../audio/zzfxPresets";
import type { CombatFeelController } from "./CombatFeelController";
import { COMBAT_FEEL_PRESETS } from "./combatFeelPresets";
import type { Point } from "./springTween";

const HARVEST_CHAIN_MS = 700;

export class JuiceBus {
  private harvestPitch = 0;
  private lastHarvestMs = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly feel?: Pick<CombatFeelController, "triggerImpact">,
    private readonly emitParticles?: (event: VfxEvent) => void,
    private readonly playSound: typeof playSfx = playSfx,
  ) {}

  emitRiposteBurst(at?: Point): void {
    this.playSound("riposteClang");
    this.feel?.triggerImpact(65, COMBAT_FEEL_PRESETS.shake.kill, 0.035);
    if (at) this.burst(EVT.hit, at, { kind: "guard", color: "#ffe1a3" });
  }

  emitPerfectRiposte(
    at: Point | undefined,
    elements: readonly unknown[],
  ): void {
    const { hitstopMs, zoomAmount } = RIPOSTE_BURST;
    this.playSound("riposteClang");
    this.feel?.triggerImpact(
      hitstopMs,
      COMBAT_FEEL_PRESETS.shake.kill,
      zoomAmount,
      true,
    );
    if (elements.includes("ice")) {
      this.playSound("iceShatter");
      if (at)
        this.burst(EVT.collected, at, {
          material: "stone",
          color: "#b9ecff",
          count: 15,
        });
    }
    if (elements.includes("scorched")) {
      this.playSound("torchFlare");
      if (at) this.burst(EVT.hit, at, { kind: "finisher", color: "#ffb063" });
    }
    if (at && elements.includes("water"))
      this.burst("element.steam", at, { count: 16 });
    if (at && !elements.length)
      this.burst(EVT.hit, at, { kind: "guard", color: "#ffe1a3" });
  }

  emitHarvestChain(at?: Point, timeMs = performance.now()): void {
    this.harvestPitch =
      timeMs - this.lastHarvestMs > HARVEST_CHAIN_MS
        ? 0
        : Math.min(MAX_HARVEST_PITCH_INDEX, this.harvestPitch + 1);
    this.lastHarvestMs = timeMs;
    this.playSound("harvestPop", this.harvestPitch);
    if (at) this.burst(EVT.collected, at, { material: "plant", count: 4 });
  }

  emitCampEntered(at: Point): void {
    this.playSound("campChord");
    this.burst(EVT.campEmber, at, { count: 5, color: "#ffca7a" });
  }

  emitHarvestPickup(comboIndex: number, at: Point): void {
    this.playSound("harvestPop", comboIndex);
    this.burst(EVT.collected, at, { material: "plant", count: 2 });
  }

  emitFishingBite(at: Point): void {
    this.playSound("fishingSplash");
    this.burst(EVT.collected, at, {
      kind: "fishing_bite",
      material: "water",
      count: 7,
      color: "#a8e2f1",
    });
  }

  emitFishingCatch(at: Point): void {
    this.playSound("fishingCatch");
    this.burst(EVT.collected, at, {
      material: "water",
      count: 5,
      color: "#c5f2f5",
    });
  }

  emitBuildCompleted(at: Point): void {
    this.playSound("buildBounce");
    this.burst(EVT.collected, at, {
      material: "wood",
      color: "#d4ae7d",
      count: 6,
    });
    this.burst(EVT.campEmber, at, { count: 3, color: "#ffba72" });
  }

  /** Routes existing audio cues without replaying the gathering particles from Scenery. */
  playEventSound(name: SfxName, event: GameEvent): void {
    const { x, y } = event;
    const at = x === null || y === null ? undefined : { x, y };
    if (name === "riposte_arm" && Array.isArray(event.payload.elements))
      this.emitPerfectRiposte(at, event.payload.elements);
    else if (name === "riposte_strike" && event.payload.adventure !== true)
      this.emitRiposteBurst(at);
    else if (event.type === EVT.postureBroken) {
      this.playSound(name);
      if (at)
        this.burst(EVT.hit, at, { kind: "hurt", color: "#d59193", count: 5 });
    } else if (event.type === EVT.bossStaggered) {
      this.playSound(name);
      this.feel?.triggerImpact(
        125,
        COMBAT_FEEL_PRESETS.shake.blast,
        0.05,
        true,
      );
      if (at)
        this.burst(EVT.hit, at, { kind: "guard", color: "#ffd887", count: 24 });
    } else if (event.type === EVT.arenaBlast) {
      this.playSound(name);
      this.feel?.triggerImpact(
        75,
        COMBAT_FEEL_PRESETS.shake.blast,
        0.035,
        true,
      );
      if (at) this.burst(EVT.campEmber, at, { count: 24, color: "#ffab64" });
    } else if (event.type === EVT.boonSelected) {
      this.playSound(name);
      if (at) this.burst(EVT.campEmber, at, { count: 12, color: "#ffd285" });
    } else if (name === "gather") this.emitHarvestChain();
    else if (event.type === EVT.itemPicked && name === "pickup")
      this.emitHarvestChain(at);
    else this.playSound(name);
  }

  private burst(
    type: VfxEvent["type"],
    at: Point,
    payload: VfxEvent["payload"],
  ): void {
    const { x, y } = at;
    if (Number.isFinite(x) && Number.isFinite(y))
      this.emitParticles?.({ type, x, y, payload });
  }
}
