import { eastBank, setEastOpening } from "@/features/forestEdge/sim/deer";
import type { Journal } from "@/timeline/events";
import {
  futureEcology,
  initialEcology,
} from "@/timeline/projections/futureEcology";
import { visualEchoes } from "@/timeline/projections/visualEchoes";

import { parseForestSave } from "@/features/forestEdge/sim/save";
import { type ForestState, freshForest } from "@/features/forestEdge/sim/state";
import { near, position } from "@/features/forestEdge/sim/terrain";
import type { Command, Form } from "@/timeline/types";

export function readFuture(raw: string) {
  const state = parseForestSave(JSON.parse(raw));
  if (!state) throw new Error("invalid expedition");
  return state;
}
export const futureAdapter = {
  create: () => JSON.stringify(freshForest()),
  inspect(raw: string, form: Form) {
    if (form.era !== "future" || form.kind !== "deer")
      throw new Error("invalid deer");
    const state = readFuture(raw);
    const { x, y } = position(state);
    return { x, y, hp: state.health };
  },
};

// A mature shelterbelt starts at the cover cap. Replay only on entry, from a
// fixed seed, never from the previous visit or the local expedition clock.
export function eastHabitat(journal: Journal, presentDay: number) {
  const seed = initialEcology(journal.worldId);
  const zones = { ...seed.zones, valley: { cover: 100, traces: 0 } };
  return futureEcology({ ...seed, zones }, journal, presentDay);
}

export function eastProjection(journal: Journal, presentDay: number) {
  const ecology = eastHabitat(journal, presentDay);
  return {
    presentDay: ecology.presentDay,
    appliedEventSeq: ecology.appliedEventSeq,
    open: ecology.zones.valley.cover < 100,
    flowing: visualEchoes(journal).canal === "restored",
  };
}

export function prepareFuture(
  raw: string,
  journal: Journal,
  presentDay: number,
) {
  const state = readFuture(raw);
  setEastOpening(state, eastProjection(journal, presentDay).open);
  return JSON.stringify(state);
}

export function canalObserved(journal: Journal) {
  const latest = journal.events.findLast(
    (e) =>
      "request" in e || (e.kind === "future.observe" && e.landmark === "canal"),
  );
  return latest?.kind === "future.observe";
}

export function observeCanal(journal: Journal, state: ForestState): Command[] {
  if (!near(state, eastBank)) return [];
  const lastTrip = journal.events.findLast((e) => e.kind === "present.descent");
  if (!lastTrip || lastTrip.request.route.targetForm.era !== "future")
    return [];
  const commandId = `observe:${lastTrip.request.txId}`;
  if (journal.events.some((e) => e.commandId === commandId)) return [];
  return [
    {
      kind: "future.observe",
      landmark: "canal",
      zone: "valley",
      worldId: journal.worldId,
      commandId,
      presentDay: lastTrip.presentDay,
    },
  ];
}
