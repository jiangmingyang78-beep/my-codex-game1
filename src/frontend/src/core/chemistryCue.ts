import { emitGameplayCue } from "./gas/gameplayCues";
import type { GameEvent } from "./types";

export type ChemistryCue =
  | "steam_burst"
  | "flash_freeze"
  | "shatter"
  | "polarity_shatter"
  | "crystal_form"
  | "crystal_break";

export function chemistryCue(
  events: GameEvent[],
  kind: ChemistryCue,
  x: number,
  y: number,
  stage: number,
  payload: Record<string, unknown> = {},
): void {
  const tag = `element.cue.${kind}` as const;
  emitGameplayCue(events, [tag], tag, x, y, { ...payload, stage });
}
export function chemistryTileCue(
  events: GameEvent[],
  kind: ChemistryCue,
  tile: { x: number; y: number },
  tileSize: number,
  stage: number,
  toward?: { x: number; y: number },
): void {
  chemistryCue(
    events,
    kind,
    (tile.x + 0.5) * tileSize,
    (tile.y + 0.5) * tileSize,
    stage,
    toward ? { towardX: toward.x, towardY: toward.y } : {},
  );
}
