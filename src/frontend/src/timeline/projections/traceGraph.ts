import bank from "../../data/traceGraph/bank.json";
import campSite from "../../data/traceGraph/camp.json";
import cellar from "../../data/traceGraph/cellar.json";
import { type Journal, progressOf, verifiedEvents } from "../events";
import { immutable } from "../records";
import { canalEcho } from "./visualEchoes";

const copy = {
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
    witnessed: { en: "Recorded", zh: "已记录" },
  },
};

let texts: typeof copy | undefined;

type Evidence = {
  plans: number;
  repair: number;
  fell: boolean;
  visit: number;
  channel?: "wet" | "dry";
};

// Keep two recent projections for switching between histories or repair states.
// Retain only the latest event array. Never reuse by cursor or event
// count alone: histories can differ at the same sequence in the same world.
type Entry = Evidence & {
  worldId: string;
  available: boolean;
  view: ReturnType<typeof buildSnapshot>;
};
let last: Entry | undefined;
let previous: Entry | undefined;
let lastEvents: Journal["events"] | undefined;
let lastRepair = false;

export function traceSnapshot(world: Journal, canRepair = false) {
  const events = verifiedEvents(world);
  if (
    last &&
    lastEvents === events &&
    last.worldId === world.worldId &&
    lastRepair === canRepair
  )
    return last.view;
  let plans = 0;
  let repair = 0;
  let fell = false;
  let flowing = false;
  let departure: (typeof events)[number] | undefined;
  let candidate = 0;
  let atObservation = false;
  let visit = 0;
  let channel: Evidence["channel"];
  let count = 0;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    switch (e.kind) {
      case "present.fell":
        if (e.zone === "valley") fell = true;
        break;
      case "past.knowledge_discovered":
      case "present.landmark_built_or_repaired":
      case "past.repair": {
        const echo = canalEcho(e);
        if (echo) flowing = echo === "restored";
        if (e.zone === "valley") {
          if (
            e.kind === "past.knowledge_discovered" &&
            e.knowledgeId === "sluice"
          )
            plans = e.seq;
          if (
            e.kind === "present.landmark_built_or_repaired" &&
            e.landmark === "canal"
          )
            repair = e.seq;
        }
        break;
      }
      case "present.descent":
      case "past.descent":
      case "future.descent":
        if (e.kind === "future.descent" && count === 1 && candidate) {
          visit = candidate;
          channel = atObservation ? "wet" : "dry";
        }
        departure = e;
        count = candidate = 0;
        break;
      case "future.observe":
        if (e.landmark !== "canal") break;
        count++;
        if (
          departure?.kind === "present.descent" &&
          departure.request.route.targetForm.era === "future" &&
          e.zone === "valley" &&
          e.presentDay === departure.presentDay &&
          e.commandId === `observe:${departure.request.txId}`
        ) {
          candidate = e.seq;
          atObservation = flowing;
        }
        break;
    }
  }
  const available =
    !!plans &&
    !repair &&
    canRepair &&
    progressOf(world).activeForm.era === "present";
  lastEvents = events;
  lastRepair = canRepair;
  for (let i = 0; i < 2; i++) {
    const entry = i === 0 ? last : previous;
    if (
      entry &&
      entry.worldId === world.worldId &&
      entry.plans === plans &&
      entry.repair === repair &&
      entry.fell === fell &&
      entry.visit === visit &&
      entry.channel === channel &&
      entry.available === available
    ) {
      if (entry !== last) {
        previous = last;
        last = entry;
      }
      return entry.view;
    }
  }
  const evidence = { plans, repair, fell, visit, channel };
  const view = buildSnapshot(evidence, available);
  previous = last;
  last = { ...evidence, worldId: world.worldId, available, view };
  return view;
}

function factReveals() {
  return {
    ...cellar.factReveals,
    ...campSite.factReveals,
    ...bank.factReveals,
  };
}

function observation<K extends keyof ReturnType<typeof factReveals>>(
  reveals: ReturnType<typeof factReveals>,
  id: K,
  seq?: number,
) {
  return seq
    ? ({
        id,
        revealId: reveals[id],
        kind: "observed",
        status: "recorded",
        evidenceSeq: seq,
      } as const)
    : ({
        id,
        revealId: reveals[id],
        kind: "observed",
        status: "unknown",
      } as const);
}

export function traceFacts(world: Journal, canRepair = false) {
  return traceSnapshot(world, canRepair).facts;
}

function buildFacts(
  { plans, repair, visit, channel }: Evidence,
  available: boolean,
) {
  const reveals = factReveals();
  return {
    plans: observation(reveals, "aq.obs.blueprint", plans),
    pastFlow: observation(reveals, "aq.obs.past_flow"),
    leyline: {
      id: "aq.clue.leyline_reading",
      revealId: reveals["aq.clue.leyline_reading"],
      kind: "clue",
      status: "unknown",
    },
    canRepair: {
      id: "aq.act.can_repair",
      revealId: reveals["aq.act.can_repair"],
      kind: "actionable",
      available,
    },
    repair: observation(reveals, "aq.obs.repaired", repair),
    dry: {
      id: "aq.clue.dry_channel",
      revealId: reveals["aq.clue.dry_channel"],
      kind: "clue",
      status: channel === "dry" ? "reconstructed" : "unknown",
      evidenceSeq: channel === "dry" ? visit : undefined,
    },
    visit: {
      ...observation(reveals, "aq.obs.future_east_bank", visit),
      channel,
    },
    deer: observation(reveals, "aq.obs.deer_path"),
  } as const;
}

function buildSnapshot(evidence: Evidence, available: boolean) {
  // Localized strings never change. Copy and freeze the shared JSON once;
  // only freeze objects owned by this projection on subsequent misses.
  texts ??= immutable(copy);
  const graph = texts;
  const facts = buildFacts(evidence, available);
  const plans = facts.plans.status === "recorded";
  const repair = facts.repair.status === "recorded";
  const { fell } = evidence;
  const channel = facts.visit.channel && graph.bank[facts.visit.channel];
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
  const present = node("camp", camp, plans ? graph.camp.rumor : undefined);
  if (facts.canRepair.available) present.notes.push(graph.camp.available);
  const nodes = [
    node("cellar", plans ? [graph.cellar.plans] : []),
    present,
    node(
      "bank",
      channel ? [graph.bank.visit, channel] : [],
      repair ? graph.bank.rumor : undefined,
    ),
  ];
  for (const item of nodes) {
    Object.freeze(item.notes);
    Object.freeze(item);
  }
  for (const fact of Object.values(facts)) Object.freeze(fact);
  return Object.freeze({
    nodes: Object.freeze(nodes),
    facts: Object.freeze(facts),
  });
}

export function traceGraph(world: Journal, canRepair = false) {
  return traceSnapshot(world, canRepair).nodes;
}
