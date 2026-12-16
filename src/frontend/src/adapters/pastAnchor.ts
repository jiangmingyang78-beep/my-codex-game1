import { EVT } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";
import type { CausalEvent, Command } from "@/timeline/types";

export const cellarId = "lin_old_cellar";

export function hasBlueprint(events: readonly CausalEvent[]) {
  return events.some(
    (event) =>
      event.kind === "past.knowledge_discovered" &&
      event.knowledgeId === "sluice",
  );
}

// Only the native inspect result can activate this anchor. A named interaction
// can bypass nearestInteractable, so also validate range against the live map.
export function discovery(
  worldId: string,
  presentDay: number,
  history: readonly CausalEvent[],
  events: readonly GameEvent[],
  state: RunState,
  sys: Systems,
): Command | undefined {
  const cellar = sys.world.objects.get(cellarId);
  if (
    cellar?.kind !== "story_prop" ||
    state.status !== "playing" ||
    !events.some(
      (e) => e.type === EVT.notice && e.payload.objectId === cellarId,
    ) ||
    Math.hypot(state.hero.x - cellar.x, state.hero.y - cellar.y) >
      sys.world.tileSize * sys.data.balance.hero.interactRangeTiles ||
    hasBlueprint(history)
  )
    return;
  return {
    kind: "past.knowledge_discovered",
    commandId: "past.lin_old_cellar.sluice",
    worldId,
    presentDay,
    zone: "valley",
    knowledgeId: "sluice",
    visualEcho: { canal: "damaged" },
  };
}
