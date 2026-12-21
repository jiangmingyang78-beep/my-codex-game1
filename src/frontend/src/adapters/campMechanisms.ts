import { wickInstance } from "@/timeline/anchorHistory";
import type { Command, Zone } from "@/timeline/types";
import type { Manifest } from "./storage/manifest";

export type Choice = "route" | "finish" | "confirm" | Zone;

export function opportunities({ events }: Pick<Manifest, "events">) {
  const receipt = events.find(
    (e) =>
      e.kind === "past.descent" && e.request.relic?.instanceId === wickInstance,
  );
  return {
    route: events.find((e) => e.kind === "past.silt_cleared"),
    started: events.find((e) => e.kind === "present.route_started"),
    confirmed: events.some((e) => e.kind === "present.wick_confirmed"),
    receipt: events.some((e) => e.kind === "past.wick_lit")
      ? receipt
      : undefined,
    planted: events.findLast((e) => e.kind === "present.replant"),
  };
}

export function campChoice(
  current: Manifest,
  worldId: string,
  presentDay: number,
  choice: Choice,
  intentId: string,
): { command: Command; cost: Record<string, number> } | null {
  const { events } = current;
  if (
    current.activeForm.era !== "present" ||
    !events.some((e) => e.kind === "past.knowledge_discovered")
  )
    return null;
  const { route, started, receipt, confirmed, planted } =
    opportunities(current);
  const base = {
    worldId,
    presentDay,
    commandId: `mech:${intentId}:0`,
    zone: "valley" as const,
  };
  if (choice === "confirm")
    return receipt && !confirmed
      ? {
          cost: {},
          command: {
            ...base,
            kind: "present.wick_confirmed",
            parentEventId: receipt.eventId,
          },
        }
      : null;
  if (choice === "valley" || choice === "ridge")
    return planted?.presentDay === presentDay
      ? null
      : {
          cost: {},
          command: {
            ...base,
            kind: "present.replant",
            zone: choice,
            amount: 1,
          },
        };
  if (events.some((e) => e.kind === "present.landmark_built_or_repaired"))
    return null;
  if (choice === "route" && route && !started)
    return {
      cost: { wood: 1 },
      command: {
        ...base,
        kind: "present.route_started",
        parentEventId: route.eventId,
      },
    };
  if (choice === "finish" && started && presentDay > started.presentDay)
    return {
      cost: {},
      command: {
        ...base,
        kind: "present.landmark_built_or_repaired",
        landmark: "canal",
        visualEcho: { canal: "restored" },
      },
    };
  return null;
}
