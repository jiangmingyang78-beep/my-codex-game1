import { EVT } from "@/core/events";
import type { VfxEvent } from "@/core/vfxBridge";
import type { Point } from "./springTween";

/** Extra bursts only. Scenery emits the normal event mapping once. */
export class FeedbackParticles {
  constructor(private readonly emit?: (event: VfxEvent) => void) {}

  private burst(
    type: VfxEvent["type"],
    at: Point | undefined,
    payload: VfxEvent["payload"],
  ): void {
    if (at && Number.isFinite(at.x) && Number.isFinite(at.y))
      this.emit?.({ type, x: at.x, y: at.y, payload });
  }

  guard(at?: Point): void {
    this.burst(EVT.hit, at, { kind: "guard", color: "#ffe1a3" });
  }

  ice(at?: Point): void {
    this.burst(EVT.collected, at, {
      material: "stone",
      color: "#b9ecff",
      count: 15,
    });
  }

  scorched(at?: Point): void {
    this.burst(EVT.hit, at, { kind: "finisher", color: "#ffb063" });
  }

  steam(at?: Point): void {
    this.burst("element.steam", at, { count: 16 });
  }

  harvest(at: Point | undefined, count: number): void {
    this.burst(EVT.collected, at, { material: "plant", count });
  }

  camp(at: Point): void {
    this.burst(EVT.campEmber, at, { count: 5, color: "#ffca7a" });
  }

  fishingBite(at: Point): void {
    this.burst(EVT.collected, at, {
      kind: "fishing_bite",
      material: "water",
      count: 7,
      color: "#a8e2f1",
    });
  }

  fishingCatch(at: Point): void {
    this.burst(EVT.collected, at, {
      material: "water",
      count: 5,
      color: "#c5f2f5",
    });
  }

  build(at: Point): void {
    this.burst(EVT.collected, at, {
      material: "wood",
      color: "#d4ae7d",
      count: 6,
    });
    this.burst(EVT.campEmber, at, { count: 3, color: "#ffba72" });
  }

  postureBreak(at?: Point): void {
    this.burst(EVT.hit, at, { kind: "hurt", color: "#d59193", count: 5 });
  }

  bossStagger(at?: Point): void {
    this.burst(EVT.hit, at, { kind: "guard", color: "#ffd887", count: 24 });
  }

  arenaBlast(at?: Point): void {
    this.burst(EVT.campEmber, at, { count: 24, color: "#ffab64" });
  }

  boon(at?: Point): void {
    this.burst(EVT.campEmber, at, { count: 12, color: "#ffd285" });
  }
}
