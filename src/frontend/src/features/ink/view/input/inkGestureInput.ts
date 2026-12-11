import type { InkGestureCommand, InkTile } from "@/core/inkGestureCommand";
import { INK_GESTURE as rules } from "../../sim/inkAbilityConfig";
import { drawInkStroke } from "../fx/inkBrushStroke";
import {
  type InkStrokePoint,
  recognizeInkGesture,
} from "./inkGestureRecognizer";
import "./inkGestureInput.css";

interface BrushHost {
  brushSound?(speed: number): void;
  canvas: HTMLCanvasElement;
  canUse(): boolean;
  ready(): boolean;
  toWorld(x: number, y: number): InkTile;
  tileSize: number;
}
type Cast = InkGestureCommand | "reshape";
const capture = { capture: true } as const;

export class InkGestureInput {
  private readonly listeners = new AbortController();
  private readonly layer = document.createElement("canvas");
  private readonly hint = document.createElement("div");
  private stroke: InkStrokePoint[] = [];
  private activeSince: number | undefined;
  private heldSince: number | undefined;
  private mouseId: number | undefined;
  private touchId: number | undefined;
  private timer = 0;
  private paintFrame = 0;
  private previewAt = 0;
  private highlight?: string;
  private readonly pending: Cast[] = [];

  constructor(private readonly host: BrushHost) {
    this.layer.className = "ink-gesture-trace";
    this.layer.hidden = true;
    this.layer.setAttribute("aria-hidden", "true");
    this.hint.className = "ink-gesture-hint";
    this.hint.hidden = true;
    this.hint.role = "status";
    this.hint.textContent =
      "Slash to cleave · Circle to reshape · Hook to seal";
    document.body.append(this.layer, this.hint);
    const options = { ...capture, signal: this.listeners.signal };
    window.addEventListener("keydown", this.keyDown, options);
    window.addEventListener("keyup", this.keyUp, options);
    window.addEventListener("pointerdown", this.pointerDown, options);
    window.addEventListener("pointermove", this.pointerMove, options);
    window.addEventListener("pointerup", this.pointerUp, options);
    window.addEventListener("pointercancel", this.pointerCancel, options);
    window.addEventListener("lostpointercapture", this.pointerCancel, options);
    window.addEventListener("blur", this.cancel, options);
    document.addEventListener("visibilitychange", this.visibility, options);
  }

  get active(): boolean {
    return this.activeSince !== undefined && this.host.canUse();
  }

  take(allowFallback = true): Cast | undefined {
    if (this.pending[0] !== "reshape" || allowFallback)
      return this.pending.shift();
  }

  private start(): void {
    if (this.heldSince !== undefined) return;
    this.heldSince = performance.now();
    this.timer = window.setTimeout(() => this.enter(), rules.holdSec * 1000);
  }

  private enter(): void {
    window.clearTimeout(this.timer);
    if (
      this.heldSince === undefined ||
      !this.host.canUse() ||
      !this.host.ready()
    )
      return;
    this.activeSince = performance.now();
    this.layer.width = window.innerWidth;
    this.layer.height = window.innerHeight;
    this.layer.hidden = this.hint.hidden = false;
    this.timer = window.setTimeout(
      () => this.finish(),
      rules.maxRealSec * 1000,
    );
    this.queuePaint();
  }

  private finish(): void {
    if (this.heldSince === undefined) return;
    if (this.host.canUse()) {
      let cast: Cast = "reshape";
      if (this.active) {
        const result = recognizeInkGesture(
          this.stroke,
          rules.minScore,
          rules.minStrokePx,
        );
        const toTile = (p: InkTile) => ({
          x: Math.floor(p.x / this.host.tileSize),
          y: Math.floor(p.y / this.host.tileSize),
        });
        if (result.gesture === "slash")
          cast = {
            type: "INK_GESTURE_CAST",
            gestureType: "slash",
            start: toTile(result.startWorld),
            end: toTile(result.endWorld),
          };
        else if (result.gesture !== "fallback")
          cast = {
            type: "INK_GESTURE_CAST",
            gestureType: result.gesture,
            center: toTile(result.centroidWorld),
          };
      }
      this.pending.push(cast);
    }
    this.reset();
  }

  private reset(): void {
    window.clearTimeout(this.timer);
    window.cancelAnimationFrame(this.paintFrame);
    this.paintFrame = this.previewAt = 0;
    this.highlight = undefined;
    this.heldSince = this.activeSince = this.mouseId = this.touchId = undefined;
    this.stroke.length = 0;
    this.layer.hidden = this.hint.hidden = true;
  }

  cancel = (): void => {
    this.reset();
    this.pending.length = 0;
  };

  destroy(): void {
    this.cancel();
    this.listeners.abort();
    this.layer.remove();
    this.hint.remove();
  }

  private visibility = () => {
    if (document.hidden) this.cancel();
  };
  private keyDown = (event: KeyboardEvent) => {
    if (
      event.code !== "KeyX" ||
      event.repeat ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !this.host.canUse() ||
      (event.target instanceof Element &&
        event.target.closest(
          "input, select, textarea, [contenteditable], [data-game-input-block]",
        ))
    )
      return;
    event.preventDefault();
    this.start();
  };

  private keyUp = (event: KeyboardEvent) => {
    if (event.code !== "KeyX" || this.touchId !== undefined) return;
    this.finish();
  };

  private pointerDown = (event: PointerEvent) => {
    if (
      event.button !== 0 ||
      !this.host.canUse() ||
      !(event.target instanceof Element)
    )
      return;
    const brush = event.target.closest("[data-ink-brush]");
    if (brush && this.heldSince === undefined) {
      this.touchId = event.pointerId;
      brush.setPointerCapture(event.pointerId);
      this.start();
    } else if (
      this.heldSince !== undefined &&
      this.touchId === undefined &&
      event.target === this.host.canvas
    ) {
      this.mouseId = event.pointerId;
    } else return;
    event.preventDefault();
    event.stopPropagation();
    this.sample(event);
  };

  private pointerMove = (event: PointerEvent) => {
    if (this.heldSince === undefined) return;
    if (
      this.touchId !== undefined
        ? this.touchId !== event.pointerId
        : event.pointerType !== "mouse" ||
          (this.mouseId === undefined && event.target !== this.host.canvas)
    )
      return;
    this.sample(event);
  };

  private pointerUp = (event: PointerEvent) => {
    if (event.pointerId !== this.touchId && event.pointerId !== this.mouseId)
      return;
    this.sample(event);
    this.finish();
  };

  private pointerCancel = (event: PointerEvent) => {
    if (event.pointerId === this.touchId || event.pointerId === this.mouseId)
      this.cancel();
  };

  private sample(event: PointerEvent): void {
    const { clientX: x, clientY: y } = event;
    const last = this.stroke.at(-1);
    if (!last && this.touchId !== undefined) {
      const bounds = this.host.canvas.getBoundingClientRect();
      if (
        x < bounds.left ||
        x > bounds.right ||
        y < bounds.top ||
        y > bounds.bottom
      )
        return;
    }
    if (last && Math.hypot(x - last.x, y - last.y) < 2) return;
    if (this.stroke.length === 160)
      this.stroke = this.stroke.filter((_, i) => i % 2 === 0);
    this.stroke.push({
      x,
      y,
      world: this.host.toWorld(x, y),
      time: performance.now(),
    });
    if (this.active) {
      if (last?.time !== undefined)
        this.host.brushSound?.(
          Math.hypot(x - last.x, y - last.y) /
            Math.max(1, performance.now() - last.time),
        );
      this.queuePaint();
    }
  }

  private queuePaint(): void {
    if (this.paintFrame) return;
    this.paintFrame = requestAnimationFrame((now) => {
      this.paintFrame = 0;
      const context = this.layer.getContext("2d");
      if (!context || !this.active) return;
      if (now >= this.previewAt) {
        this.previewAt = now + 95;
        const preview = recognizeInkGesture(
          this.stroke,
          rules.minScore - 0.08,
          rules.minStrokePx,
        );
        this.highlight =
          preview.gesture === "seal"
            ? "#e54a3b"
            : preview.gesture === "fallback"
              ? undefined
              : "#f4eee1";
      }
      context.clearRect(0, 0, this.layer.width, this.layer.height);
      drawInkStroke(context, this.stroke, this.highlight);
    });
  }
}
