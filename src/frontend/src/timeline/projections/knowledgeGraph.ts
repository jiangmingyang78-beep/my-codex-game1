import { type Journal, verifiedEvents } from "../events";
import type { Landmark } from "../types";

const rules = [
  { landmark: "canal", blueprint: "sluice", requires: "water" },
  { landmark: "grove", blueprint: "nursery", requires: "seeds" },
] as const satisfies readonly {
  landmark: Landmark;
  blueprint: string;
  requires: string;
}[];

export type Conditions = Readonly<
  Record<(typeof rules)[number]["requires"], boolean>
>;
export function knowledgeGraph(world: Journal, available: Conditions) {
  return rules.map((rule) => {
    const history = verifiedEvents(world).filter((e) =>
      e.kind === "past.knowledge_discovered"
        ? e.knowledgeId === rule.blueprint
        : "landmark" in e && e.landmark === rule.landmark,
    );
    const completed = history.find(
      (e) => e.kind === "past.repair" || e.kind === "past.knowledge_discovered",
    );
    return {
      worldId: world.worldId,
      landmark: rule.landmark,
      history: history.map((e) => e.eventId),
      available: !completed && available[rule.requires],
      ...(completed
        ? { blueprint: rule.blueprint, completedBy: completed.eventId }
        : {}),
    } as const;
  });
}
