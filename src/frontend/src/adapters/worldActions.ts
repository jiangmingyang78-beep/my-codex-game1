import {
  returningWithWick,
  wickInstance,
  wickItem,
} from "@/timeline/anchorHistory";
import type { Command, Descent, Route } from "@/timeline/types";
import type { LiveWorld } from "./liveWorld";
import type { Manifest } from "./storage/manifest";

export function checkpointCommands(
  live: LiveWorld,
  commands: readonly Command[] = [],
): readonly Command[] {
  if (live.form.era !== "present") return commands;
  const presentDay = live.presentDay;
  const last = live.journal.events.at(-1)?.presentDay ?? 1;
  if (presentDay <= last) return commands;
  return [
    ...commands.map((command) => ({ ...command, presentDay })),
    {
      kind: "present.day",
      zone: "valley",
      worldId: live.worldId,
      commandId: `camp.day.${presentDay}`,
      presentDay,
    },
  ];
}

export function descentFor(
  current: Manifest,
  route: Route,
  txId: string,
): Descent {
  const request = { txId, route };
  const instanceId = "old_cellar.sluice";
  const { relics, events } = current;
  if (route.activeForm.era === "past" && returningWithWick(events)) {
    const slot = ([0, 1, 2] as const).find(
      (i) => i < relics.capacity && !relics.slots[i],
    );
    if (slot === undefined) throw new Error("occupied slot");
    return {
      ...request,
      relic: {
        kind: "acquire",
        txId,
        slot,
        instanceId: wickInstance,
        itemId: wickItem,
      },
    };
  }
  if (
    route.activeForm.era === "past" &&
    !relics.slots[0] &&
    events.some((e) => e.kind === "past.knowledge_discovered") &&
    !relics.receipts.some((r) => r.action.instanceId === instanceId)
  )
    return {
      ...request,
      relic: {
        kind: "acquire",
        txId,
        slot: 0,
        instanceId,
        itemId: "sluice_fragment",
      },
    };
  const slot = relics.slots[0];
  if (
    route.activeForm.era === "future" &&
    slot?.instanceId === instanceId &&
    slot.stage === "acquired" &&
    events.some((e) => e.kind === "present.landmark_built_or_repaired")
  )
    return {
      ...request,
      relic: { kind: "transform", txId, instanceId, itemId: "river_glass" },
    };
  return request;
}
