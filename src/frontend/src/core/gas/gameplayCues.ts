import type { GameEvent } from "../types";

export type GameplayCueTag =
  | `Cue.${string}`
  | `ink.cue.${string}`
  | `director.cue.${string}`
  | `element.cue.${string}`;
type CueHandler = (event: GameEvent) => void;

/** Keep the original gameplay event envelope for tapes and existing event consumers. */
export function emitGameplayCue(
  events: GameEvent[],
  cues: readonly GameplayCueTag[],
  type: string,
  x: number | null,
  y: number | null,
  payload: Record<string, unknown>,
): void {
  events.push({ type, x, y, payload, cues });
}

/** Per-view subscriptions. Simulation records cues without loading any listener. */
export class GameplayCues {
  private readonly listeners = new Map<string, Set<CueHandler>>();

  on(cue: GameplayCueTag, handler: CueHandler): () => void {
    return this.onEvent(cue, handler);
  }

  onEvent(event: string, handler: CueHandler): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    bucket.add(handler);
    return () => {
      bucket.delete(handler);
      if (!bucket.size && this.listeners.get(event) === bucket)
        this.listeners.delete(event);
    };
  }

  dispatch(event: GameEvent): void {
    this.emit(event.type, event);
    if (event.cues)
      for (const cue of event.cues)
        if (cue !== event.type) this.emit(cue, event);
  }

  private emit(key: string, event: GameEvent): void {
    const bucket = this.listeners.get(key);
    if (bucket) for (const listener of [...bucket]) listener(event);
  }

  clear(): void {
    this.listeners.clear();
  }
}
