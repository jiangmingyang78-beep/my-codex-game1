import { type Journal, verifiedEvents } from "../events";
import type {
  VisualEchoDelta,
  VisualEchoTargetId,
  VisualEchoVariant,
} from "../types";

const baseline: Readonly<Record<VisualEchoTargetId, VisualEchoVariant>> = {
  canal: "baseline",
  grove: "baseline",
};

export function visualEchoes(world: Journal): VisualEchoDelta {
  const delta: Partial<Record<VisualEchoTargetId, VisualEchoVariant>> = {};
  for (const e of verifiedEvents(world)) {
    if ("visualEcho" in e) delta.canal = e.visualEcho.canal;
    if (e.kind === "past.repair") delta[e.landmark] = "restored";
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
