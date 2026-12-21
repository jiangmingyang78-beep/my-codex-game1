import type { Progress } from "./events";
import type { AnchorAction, CausalEvent } from "./types";

// Only causal evidence belongs here. Equipment, range, costs and previews
// are resolved outside the journal. Recheck the same prefix on cold reads.
export const wickInstance = "beacon.wick";
export const wickItem = "wick_tag";

export function isAnchorAction<T extends { kind: unknown }>(
  event: T,
): event is T & { kind: AnchorAction } {
  return (
    event.kind === "past.silt_cleared" ||
    event.kind === "past.wick_lit" ||
    event.kind === "present.route_started" ||
    event.kind === "present.wick_confirmed"
  );
}

// Only a light published during the open trip obliges its return.
export function returningWithWick(history: readonly CausalEvent[]) {
  const departure = history.findLast((e) => "request" in e);
  return (
    departure?.kind === "present.descent" &&
    history.some(
      (e) =>
        e.kind === "past.wick_lit" && e.parentEventId === departure.eventId,
    )
  );
}

export function checkAnchorHistory(
  event: CausalEvent,
  history: readonly CausalEvent[],
  progress: Progress,
) {
  const { kind } = event;
  const has = (type: CausalEvent["kind"]) =>
    history.some((e) => e.kind === type);
  if (kind === "present.landmark_built_or_repaired") {
    const work = history.find((e) => e.kind === "present.route_started");
    if (work && event.presentDay <= work.presentDay)
      throw new Error("channel still under construction");
  }
  if ("request" in event) {
    if (!has("past.wick_lit")) return false;
    const relic = event.request.relic;
    const lit = kind === "past.descent" && returningWithWick(history);
    if (
      lit &&
      (relic?.kind !== "acquire" ||
        relic.instanceId !== wickInstance ||
        relic.itemId !== wickItem)
    )
      throw new Error("missing wick transfer");
    // Legacy item names alone never establish a G3 receipt.
    if (!lit && relic?.instanceId === wickInstance)
      throw new Error("invalid wick transfer");
    return false;
  }
  if (!isAnchorAction(event)) return false;
  const parent = history.find((e) => e.eventId === event.parentEventId);
  if (
    !parent ||
    has(kind) ||
    !has("past.knowledge_discovered") ||
    !kind.startsWith(`${progress.activeForm.era}.`)
  )
    throw new Error("invalid anchor history");
  if (kind === "present.route_started") {
    if (
      parent.kind !== "past.silt_cleared" ||
      has("present.landmark_built_or_repaired")
    )
      throw new Error("missing channel route");
  } else if (kind === "present.wick_confirmed") {
    if (
      parent.kind !== "past.descent" ||
      parent.request.relic?.instanceId !== wickInstance ||
      !history.some((e) => e.kind === "past.wick_lit" && e.seq < parent.seq)
    )
      throw new Error("missing wick receipt");
  } else if (
    kind === "past.wick_lit" &&
    (!progress.relics.slots[0] ||
      Object.keys(progress.relics.slots).length >= progress.relics.capacity ||
      progress.relics.receipts.some(
        (r) => r.action.instanceId === wickInstance,
      ))
  ) {
    throw new Error("wick slot unavailable");
  } else if (
    parent.kind !== "present.descent" ||
    parent.commandId !== progress.receipts.at(-1)?.request.txId ||
    parent.presentDay !== event.presentDay
  ) {
    throw new Error("stale excursion");
  }
  return true;
}
