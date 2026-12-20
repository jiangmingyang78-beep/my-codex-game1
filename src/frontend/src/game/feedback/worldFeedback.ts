import type { GameEvent } from "@/core/types";
import { type VfxEvent, chemistryVisual, toVfxEvent } from "@/core/vfxBridge";
import { playSfx } from "../audio/sfx";

/** One ordered pass per output, including terrain replay during scene setup. */
export function presentWorldFeedback(
  events: readonly GameEvent[],
  terrain: { apply(event: GameEvent): void },
  emitParticles?: (event: VfxEvent) => void,
): void {
  let steam = 0;
  let played: Set<string> | undefined;
  for (const event of events) {
    terrain.apply(event);
    const particle = toVfxEvent(event);
    // The original steam limit skips the rest of that event, even its sound.
    if (particle?.type === "element.steam" && ++steam > 4) continue;
    if (particle) emitParticles?.(particle);
    const voice = chemistryVisual(event)?.sound;
    if (!voice || played?.has(voice)) continue;
    played ??= new Set();
    played.add(voice);
    playSfx(voice);
  }
}
