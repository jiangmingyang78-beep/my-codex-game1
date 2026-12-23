import { type Journal, verifiedEvents } from "../events";
import type {
  CausalEvent,
  VisualEchoDelta,
  VisualEchoTargetId,
  VisualEchoVariant,
} from "../types";

const baseline: Readonly<Record<VisualEchoTargetId, VisualEchoVariant>> = {
  canal: "baseline",
  grove: "baseline",
};

export function canalEcho(event: CausalEvent) {
  if ("visualEcho" in event) return event.visualEcho.canal;
  if (event.kind === "past.repair" && event.landmark === "canal")
    return "restored";
}

export function visualEchoes(world: Journal): VisualEchoDelta {
  const delta: Partial<Record<VisualEchoTargetId, VisualEchoVariant>> = {};
  for (const e of verifiedEvents(world)) {
    const canal = canalEcho(e);
    if (canal) delta.canal = canal;
    if (e.kind === "past.repair" && e.landmark === "grove")
      delta.grove = "restored";
    if (e.kind === "present.fell") delta.grove = "damaged";
    if (e.kind === "present.replant") delta.grove = "restored";
  }
  return delta;
}
export function echoView(delta: VisualEchoDelta): typeof baseline {
  return {
    canal: delta.canal ?? baseline.canal,
    grove: delta.grove ?? baseline.grove,
  };
}
