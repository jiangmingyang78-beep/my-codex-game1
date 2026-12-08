import type { RunState } from "@/core/types";
import { INK_STAGES } from "@/features/ink/sim/inkAbilityConfig";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { getWeatherDef } from "@/systems/survival/weatherSystem";
import type Phaser from "phaser";
import { toast } from "../../../../game/ui/toastBridge";
import {
  type ScrollFrame,
  type ScrollInscription,
  copyScrollFrame,
  paintScrollMount,
} from "./inkScrollPaper";

type Scroll = { png: Blob; name: string };
let active: InkScrollExport | null = null;
const listeners = new Set<() => void>();

export function inkScrollSeedNumber(seed: number): string {
  // Standard FNV-1a 32 over the unsigned seed's decimal ASCII spelling.
  const text = String(seed >>> 0);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

export function subscribeInkScroll(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function publishScroll(): void {
  for (const listener of listeners) listener();
}

export function hasSealedInkScroll(): boolean {
  return !!active?.sealed;
}

function download({ png, name }: Scroll): void {
  const url = URL.createObjectURL(png);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSealedInkScroll(): void {
  if (active?.sealed) download(active.sealed);
}

export function saveCurrentInkScroll(): void {
  void active?.saveCurrent();
}

function pngFrom(frame: ScrollFrame, note: ScrollInscription): Promise<Blob> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        paintScrollMount(frame, note);
        frame.canvas.toBlob((png) => {
          if (png) resolve(png);
          else reject(new Error("Scroll PNG encoding failed."));
        }, "image/png");
      } catch (error) {
        reject(error);
      }
    }, 0);
  });
}

/** One scene owns the live capture source and the latest sealed collectible. */
export class InkScrollExport {
  sealed: Scroll | null = null;
  private busy = false;
  private readonly cancelCopies = new Set<() => void>();

  constructor(
    private readonly game: Phaser.Game,
    private readonly state: RunState,
  ) {
    active = this;
    publishScroll();
  }

  seal(): void {
    void this.capture(true);
  }

  async saveCurrent(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.capture(false);
    } finally {
      this.busy = false;
    }
  }

  private async capture(sealed: boolean): Promise<void> {
    const number = inkScrollSeedNumber(this.state.arenaSeed ?? this.state.seed);
    const weather = getWeatherDef(this.state.weather.weatherId).name;
    const note = {
      number,
      weather: weather + (this.state.phase === "night" ? " · Night" : " · Day"),
      stage: INK_STAGES[getInkState(this.state).stage].name,
      sealed,
    };
    let frame: ScrollFrame | null = null;
    try {
      frame = await this.copyNextFrame();
      if (!frame) return;
      const png = await pngFrom(frame, note);
      const scroll = {
        png,
        name: `emberwood-${sealed ? "sealed" : "scroll"}-${number.toLowerCase()}.png`,
      };
      if (!sealed) download(scroll);
      else if (active === this) {
        this.sealed = scroll;
        publishScroll();
        toast.gain("Scroll sealed", "ink:scroll-sealed");
      }
    } catch {
      if (active === this)
        toast.warn("Could not create the scroll.", "ink:scroll-error");
    } finally {
      if (frame) frame.canvas.width = frame.canvas.height = 0;
    }
  }

  private copyNextFrame(): Promise<ScrollFrame | null> {
    return new Promise((resolve, reject) => {
      const render = () => {
        this.cancelCopies.delete(cancel);
        try {
          resolve(copyScrollFrame(this.game.canvas));
        } catch (error) {
          reject(error);
        }
      };
      const cancel = () => {
        this.game.events.off("postrender", render);
        resolve(null);
      };
      this.cancelCopies.add(cancel);
      this.game.events.once("postrender", render);
    });
  }

  destroy(): void {
    for (const cancel of this.cancelCopies) cancel();
    this.cancelCopies.clear();
    this.sealed = null;
    if (active === this) {
      active = null;
      publishScroll();
    }
  }
}
