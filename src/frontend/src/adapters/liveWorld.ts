import type { Journal } from "@/timeline/events";
import type { Command, Form } from "@/timeline/types";
import type { Shard } from "./storage/codecs";
import type { Manifest } from "./storage/manifest";

export interface LiveWorld {
  shard: Shard;
  raw: string | null;
  form: Form;
  frozen: boolean;
  worldId: string;
  current: Manifest | null;
  journal: Journal;
  readonly presentDay: number;
  readDay?: () => number;
  save(raw: string, commands?: readonly Command[]): Promise<boolean>;
  painted(canvas: HTMLCanvasElement, snapshot: () => string): void;
  fail(error: unknown): void;
}
export let liveWorld: LiveWorld | undefined;
export function installWorld(world: LiveWorld) {
  liveWorld = world;
  const block = (event: Event) => {
    if (
      world.frozen &&
      !(
        event.target instanceof Element &&
        event.target.closest("[data-world-menu]")
      )
    ) {
      event.stopImmediatePropagation();
      if (event.cancelable) event.preventDefault();
    }
  };
  for (const type of [
    "keydown",
    "keyup",
    "pointerdown",
    "pointermove",
    "pointerup",
    "click",
    "wheel",
    "touchstart",
    "touchmove",
    "touchend",
    "mousedown",
    "mouseup",
  ])
    window.addEventListener(type, block, { capture: true, passive: false });
}
