import bank from "../../data/traceGraph/bank.json";
import campSite from "../../data/traceGraph/camp.json";
import cellar from "../../data/traceGraph/cellar.json";
import { type Journal, restoreJournal, verifiedEvents } from "../events";
import { visualEchoes } from "./visualEchoes";

const graph = {
  cellar,
  camp: campSite,
  bank,
  eras: {
    cellar: { en: "Past", zh: "过去" },
    camp: { en: "Present", zh: "现在" },
    bank: { en: "Future", zh: "未来" },
  },
  unknown: { en: "No entry yet.", zh: "暂无记录。" },
  status: {
    undiscovered: { en: "Undiscovered", zh: "未发现" },
    rumor: { en: "Rumor", zh: "传闻" },
    witnessed: { en: "Witnessed", zh: "已亲见" },
  },
};

// A matching trip identifies a recorded action, never a sighting or a position.
function lastObservation(world: Journal) {
  const events = verifiedEvents(world);
  let departure: (typeof events)[number] | undefined;
  let candidate = 0;
  let latest = 0;
  let count = 0;
  for (const e of events) {
    if ("request" in e) {
      if (e.kind === "future.descent" && count === 1 && candidate)
        latest = candidate;
      departure = e;
      count = candidate = 0;
    } else if (e.kind === "future.observe" && e.landmark === "canal") {
      count++;
      if (
        departure?.kind === "present.descent" &&
        departure.request.route.targetForm.era === "future" &&
        e.zone === "valley" &&
        e.presentDay === departure.presentDay &&
        e.commandId === `observe:${departure.request.txId}`
      )
        candidate = e.seq;
    }
  }
  if (!latest) return;
  // Later repairs must not change the channel recorded for this trip.
  const prefix = restoreJournal(world.worldId, events.slice(0, latest));
  return visualEchoes(prefix).canal === "restored"
    ? graph.bank.wet
    : graph.bank.dry;
}

export function traceGraph(world: Journal) {
  const events = verifiedEvents(world);
  const plans = events.some(
    (e) => e.kind === "past.knowledge_discovered" && e.zone === "valley",
  );
  const repair = events.some(
    (e) =>
      e.kind === "present.landmark_built_or_repaired" && e.zone === "valley",
  );
  const fell = events.some(
    (e) => e.kind === "present.fell" && e.zone === "valley",
  );
  const channel = lastObservation(world);
  const camp: (typeof graph.unknown)[] = [];
  if (repair) camp.push(graph.camp.repair);
  if (fell) camp.push(graph.camp.fell);

  function node(
    id: "cellar" | "camp" | "bank",
    records: (typeof graph.unknown)[],
    hint?: typeof graph.unknown,
  ) {
    const status = records.length
      ? "witnessed"
      : hint
        ? "rumor"
        : "undiscovered";
    return {
      id,
      status,
      label: graph.status[status],
      title: status === "undiscovered" ? graph.eras[id] : graph[id].title,
      notes: records.length ? records : [hint ?? graph.unknown],
    };
  }
  return [
    node("cellar", plans ? [graph.cellar.plans] : []),
    node("camp", camp, plans ? graph.camp.rumor : undefined),
    node(
      "bank",
      channel ? [graph.bank.visit, channel] : [],
      repair ? graph.bank.rumor : undefined,
    ),
  ];
}
