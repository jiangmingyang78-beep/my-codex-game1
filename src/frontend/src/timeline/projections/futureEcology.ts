import { type Journal, verifiedEvents } from "../events";
import type { Zone } from "../types";
import { fields, id, integer } from "../validate";

type Habitat = Readonly<{ cover: number; traces: number }>;
export type Ecology = Readonly<{
  worldId: string;
  presentDay: number;
  appliedEventSeq: number;
  zones: Readonly<Record<Zone, Habitat>>;
}>;

export function initialEcology(worldId: string): Ecology {
  id(worldId);
  return {
    worldId,
    presentDay: 1,
    appliedEventSeq: 0,
    zones: {
      valley: { cover: 50, traces: 0 },
      ridge: { cover: 50, traces: 0 },
    },
  };
}

function recover(h: Habitat, days: number) {
  // Cover regrows by one per elapsed day. Human traces survive recovery.
  return { cover: Math.min(100, h.cover + days), traces: h.traces };
}

// The journal owns command deduplication. A checkpoint consumes its contiguous tail.
export function futureEcology(
  snapshot: Ecology,
  journal: Journal,
  presentDay: number,
): Ecology {
  fields(snapshot, "worldId presentDay appliedEventSeq zones");
  id(snapshot.worldId);
  integer(snapshot.presentDay);
  integer(snapshot.appliedEventSeq, 0);
  integer(presentDay, snapshot.presentDay);
  fields(snapshot.zones, "valley ridge");
  const zones = { ...snapshot.zones };
  for (const h of [zones.valley, zones.ridge]) {
    fields(h, "cover traces");
    integer(h.cover, 0, 100);
    integer(h.traces, 0);
  }
  let day = snapshot.presentDay;
  let seq = snapshot.appliedEventSeq;
  function advance(to: number) {
    if (to === day) return;
    if (to < day) throw new Error("day regression");
    zones.valley = recover(zones.valley, to - day);
    zones.ridge = recover(zones.ridge, to - day);
    day = to;
  }
  const events = verifiedEvents(journal);
  if (journal.worldId !== snapshot.worldId) throw new Error("wrong world");
  if (seq > events.length || (events[seq - 1]?.presentDay ?? 1) > day)
    throw new Error("invalid cursor");
  for (let index = seq; index < events.length; index++) {
    const e = events[index];
    if (!e) throw new Error("missing event");
    if (e.presentDay > presentDay) break;
    advance(e.presentDay);
    seq = e.seq;
    if (
      e.kind !== "present.fell" &&
      e.kind !== "present.replant" &&
      e.kind !== "past.repair"
    )
      continue;
    const h = zones[e.zone];
    const change =
      e.kind === "present.fell"
        ? -e.amount
        : e.kind === "present.replant"
          ? e.amount
          : 0;
    integer(h.traces + 1);
    zones[e.zone] = {
      cover: Math.min(100, Math.max(0, h.cover + change)),
      traces: h.traces + 1,
    };
  }
  advance(presentDay);
  return { worldId: snapshot.worldId, presentDay, appliedEventSeq: seq, zones };
}
