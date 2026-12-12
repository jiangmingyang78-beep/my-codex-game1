import { type FireCircle, createCampEntryTracker } from "@/systems/campCircle";
import { blendCampShelter } from "@/systems/survival/weatherSystem";
import { createHarvestCombo } from "../feedback/harvestCombo";
import type { JuiceBus } from "../feedback/juiceBus";
import {
  type CanvasScaleTarget,
  type Point,
  SpringTimeline,
  applySquashStretch,
  createArcPickup,
} from "../feedback/springTween";

const PICKUP_SPACING_MS = 50;
const BUILD_SPRING_MS = 180;
const WARM_TEXT_MS = 1100;

interface Flight extends Point {
  itemId: string;
  startMs: number;
}

export class SurvivalEntityViews {
  private readonly pickups = new SpringTimeline();
  private readonly builds = new SpringTimeline();
  private readonly flights = new Set<Flight>();
  private critterWater?: { worker: number; until: number };
  private readonly springs = new Map<
    string | number,
    CanvasScaleTarget & { untilMs: number }
  >();
  private trackEntry = createCampEntryTracker();
  private nextLaunchMs = 0;
  private readonly pickupCombo = createHarvestCombo();
  private warmText?: Point & { untilMs: number };
  private circle?: FireCircle;
  private readonly shelterView = { x: 0, y: 0, radius: 0, strength: 0 };
  shelterStrength = 0;

  constructor(
    private readonly juice: Pick<
      JuiceBus,
      "emitHarvestPickup" | "emitBuildCompleted" | "emitCampEntered"
    >,
    private readonly reducedMotion: () => boolean,
  ) {}

  reset(): void {
    this.pickups.clear();
    this.builds.clear();
    this.flights.clear();
    this.critterWater = undefined;
    this.springs.clear();
    this.trackEntry = createCampEntryTracker();
    this.nextLaunchMs = 0;
    this.pickupCombo.reset();
    this.warmText = undefined;
    this.circle = undefined;
    this.shelterStrength = 0;
  }

  step(dtMs: number, playing: boolean): void {
    this.builds.advance(dtMs);
    for (const [id, spring] of this.springs)
      if (spring.untilMs <= this.builds.timeMs) this.springs.delete(id);
    if (playing) this.pickups.advance(dtMs);
  }

  syncShelter(
    at: Point,
    circle: FireCircle,
    cold: boolean,
    ageSec: number,
    dtSec: number,
    showEntry = true,
  ): void {
    const { inside, entered } = this.trackEntry(at, circle, cold, ageSec);
    this.shelterStrength = blendCampShelter(
      this.shelterStrength,
      inside,
      dtSec,
    );
    if (circle.radius > 0) this.circle = circle;
    if (entered && showEntry) {
      this.juice.emitCampEntered(at);
      this.warmText = {
        x: at.x,
        y: at.y - 17,
        untilMs: this.pickups.timeMs + WARM_TEXT_MS,
      };
    }
  }

  /** The renderer consumes this view within the current frame. */
  screenShelter(camera: Point) {
    if (!this.circle || this.shelterStrength < 0.005) return undefined;
    const { x, y, radius } = this.circle;
    this.shelterView.x = x - camera.x;
    this.shelterView.y = y - camera.y;
    this.shelterView.radius = radius;
    this.shelterView.strength = this.shelterStrength;
    return this.shelterView;
  }

  drawWarmText(ctx: CanvasRenderingContext2D, camera: Point): void {
    const text = this.warmText;
    if (!text || text.untilMs <= this.pickups.timeMs) return;
    const life = (text.untilMs - this.pickups.timeMs) / WARM_TEXT_MS;
    const rise = this.reducedMotion() ? 0 : 14 * (1 - life);
    ctx.save();
    ctx.globalAlpha = Math.min(1, life * 3);
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffbf78";
    ctx.strokeStyle = "#412829";
    ctx.lineWidth = 2;
    const x = Math.round(text.x - camera.x);
    const y = Math.round(text.y - camera.y - rise);
    ctx.strokeText("Warming up", x, y);
    ctx.fillText("Warming up", x, y);
    ctx.restore();
  }

  showCritterWater(worker: number, age: number): void {
    this.critterWater = { worker, until: age + 1.6 };
  }

  drawCritterWork(
    ctx: CanvasRenderingContext2D,
    worker: number,
    age: number,
    at: Point,
    facingLeft: boolean,
    carried?: CanvasImageSource,
  ): void {
    let x: number | undefined;
    let y: number | undefined;
    if (carried) {
      x = Math.round(at.x);
      y = Math.round(at.y);
      ctx.drawImage(carried, x + (facingLeft ? -9 : 3), y - 6, 7, 7);
    }
    const water = this.critterWater;
    if (!water || worker !== water.worker || age >= water.until) return;
    x ??= Math.round(at.x);
    y ??= Math.round(at.y);
    const lift = this.reducedMotion()
      ? 0
      : Math.round((1.6 - (water.until - age)) * 3);
    const top = y - 19 - lift;
    ctx.save();
    ctx.fillStyle = "#294865";
    ctx.fillRect(x - 2, top + 2, 5, 5);
    ctx.fillRect(x - 1, top, 3, 3);
    ctx.fillStyle = "#85d9f3";
    ctx.fillRect(x - 1, top + 3, 3, 3);
    ctx.fillRect(x, top + 1, 1, 3);
    ctx.fillStyle = "#e3f9ff";
    ctx.fillRect(x - 1, top + 3, 1, 1);
    ctx.restore();
  }

  queueHarvest(
    at: Point,
    itemId: string,
    count: number,
    target: () => Point,
    onArrive: (id: string) => void,
    arrivalSound?: (at: Point) => void,
  ): void {
    for (let unit = 0; unit < count; unit++) {
      const startMs = Math.max(this.nextLaunchMs, this.pickups.timeMs);
      this.nextLaunchMs = startMs + PICKUP_SPACING_MS;
      const flight = {
        x: at.x + ((unit % 3) - 1) * 3,
        y: at.y,
        startMs,
        itemId,
      };
      this.flights.add(flight);
      createArcPickup(
        this.pickups,
        flight,
        target,
        () => {
          this.flights.delete(flight);
          onArrive(itemId);
          if (arrivalSound) {
            arrivalSound(flight);
            return;
          }
          this.juice.emitHarvestPickup(
            this.pickupCombo.next(this.pickups.timeMs),
            flight,
          );
        },
        {
          delayMs: startMs - this.pickups.timeMs,
          durationMs: this.reducedMotion() ? 0 : undefined,
        },
      );
    }
  }

  drawPickups(draw: (itemId: string, x: number, y: number) => void): void {
    if (this.reducedMotion()) return;
    for (const flight of this.flights)
      if (flight.startMs <= this.pickups.timeMs)
        draw(flight.itemId, flight.x, flight.y);
  }

  /** A save commits in-flight items once without crediting them twice in the live world. */
  stockForSave(stock: Record<string, number>): Record<string, number> {
    if (!this.flights.size) return stock;
    const saved = { ...stock };
    for (const { itemId } of this.flights)
      saved[itemId] = (saved[itemId] ?? 0) + 1;
    return saved;
  }

  buildCompleted(id: string | number, at: Point): void {
    this.juice.emitBuildCompleted(at);
    if (this.reducedMotion()) return;
    const spring = this.springs.get(id) ?? {
      timeline: this.builds,
      scaleX: 1,
      scaleY: 1,
      untilMs: 0,
    };
    spring.untilMs = this.builds.timeMs + BUILD_SPRING_MS;
    this.springs.set(id, spring);
    applySquashStretch(spring, 1.2, 0.82, BUILD_SPRING_MS);
  }

  buildScale(id: string | number): CanvasScaleTarget | undefined {
    return this.springs.get(id);
  }
}
