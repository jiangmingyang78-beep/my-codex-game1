import { checkAnchorHistory } from "./anchorHistory";
import { id, immutable, sameData } from "./records";
import {
  type RelicLedger,
  type RelicReceipt,
  emptyRelics,
  settleRelic,
} from "./relics";
import type {
  CausalEvent,
  Command,
  Descent,
  DeviceProgress,
  Form,
  Past,
} from "./types";
import { validateCommand, validateEvent, validateRequest } from "./validate";

export type Settlement = Readonly<{ request: Descent; relic?: RelicReceipt }>;
export type Progress = Readonly<{
  activeForm: Form;
  receipts: readonly Settlement[];
  relics: RelicLedger;
}>;
const token = Symbol("verified");
class VerifiedJournal {
  readonly #progress: Progress;
  constructor(
    key: typeof token,
    readonly worldId: string,
    readonly events: readonly CausalEvent[],
    progress: Progress,
  ) {
    if (key !== token) throw new Error("unverified journal");
    this.#progress = progress;
    Object.freeze(this);
  }
  static read(world: VerifiedJournal) {
    if (!world || !(#progress in world)) throw new Error("unverified journal");
    return world.#progress;
  }
}
export type Journal = VerifiedJournal;

export const progressOf = VerifiedJournal.read;
export function verifiedEvents(world: Journal) {
  progressOf(world);
  return world.events;
}
export function newWorld(worldId: string): Journal {
  id(worldId);
  return new VerifiedJournal(
    token,
    worldId,
    Object.freeze([]),
    immutable<Progress>({
      activeForm: { era: "present", kind: "survivor" },
      receipts: [],
      relics: emptyRelics(),
    }),
  );
}

function advance(progress: Progress, event: CausalEvent): Progress {
  if (event.kind === "present.expand") {
    if (
      progress.activeForm.era !== "present" ||
      event.capacity !== progress.relics.capacity + 1
    )
      throw new Error("invalid capacity increase");
    return {
      ...progress,
      relics: { ...progress.relics, capacity: event.capacity },
    };
  }
  if (!("request" in event)) return progress;
  const { request } = event;
  if (!sameData(progress.activeForm, request.route.activeForm))
    throw new Error("invalid origin");
  const result = request.relic
    ? settleRelic(progress.relics, request.relic)
    : undefined;
  const receipt = { request, ...(result ? { relic: result.receipt } : {}) };
  return {
    activeForm: request.route.targetForm,
    receipts: [...progress.receipts, receipt],
    relics: result?.ledger ?? progress.relics,
  };
}

function payload(event: Command | CausalEvent) {
  if ("request" in event) return [event.kind, event.presentDay, event.request];
  if ("capacity" in event)
    return [event.kind, event.presentDay, event.capacity];
  return [
    event.kind,
    event.zone,
    event.presentDay,
    event.parentEventId,
    "amount" in event ? event.amount : event.landmark,
  ];
}

function hasValidParent(
  action: Command,
  parent: CausalEvent,
  progress: Progress,
) {
  if (action.kind === "present.landmark_built_or_repaired") {
    // The only validated discovery is the valley sluice blueprint.
    return parent.kind === "past.knowledge_discovered";
  }

  // Only transfers change form. The last settlement identifies the exact
  // open trip even across visits to the same hero or deer on the same day.
  if (
    parent.kind !== "present.descent" ||
    parent.commandId !== progress.receipts.at(-1)?.request.txId
  )
    return false;
  if (action.kind === "past.knowledge_discovered")
    return progress.activeForm.era === "past";
  if (action.kind !== "future.observe" || progress.activeForm.era !== "future")
    return false;
  if (!action.commandId.startsWith("observe:")) return true;
  return (
    action.commandId === `observe:${parent.request.txId}` &&
    action.presentDay === parent.presentDay &&
    action.zone === "valley" &&
    action.landmark === "canal"
  );
}

function append(
  world: Journal,
  incoming: readonly unknown[],
  mode: "commands" | "events",
) {
  let progress = progressOf(world);
  if (!Array.isArray(incoming)) throw new Error("invalid journal");
  const events = [...world.events];
  const seen = new Map(events.map((e) => [e.commandId, e]));
  const byId = new Map(events.map((e) => [e.eventId, e]));
  for (const raw of incoming) {
    const seq = events.length + 1;
    let entry: CausalEvent;
    if (mode === "events") {
      validateEvent(raw);
      entry = raw;
    } else {
      validateCommand(raw);
      entry = { ...raw, seq, eventId: `e:${seq}` } as CausalEvent;
    }
    if (entry.worldId !== world.worldId) throw new Error("wrong world");
    const prior = seen.get(entry.commandId);
    if (prior) {
      if (!sameData(payload(prior), payload(entry)))
        throw new Error("commandId conflict");
      if (mode === "events" && prior.seq !== entry.seq)
        throw new Error("conflicting event identity");
      continue;
    }
    if (entry.seq !== seq) throw new Error("invalid sequence");
    if (entry.presentDay < (events.at(-1)?.presentDay ?? 1))
      throw new Error("day regression");
    const anchor = checkAnchorHistory(entry, events, progress);
    if (!anchor && "parentEventId" in entry && entry.parentEventId) {
      const parent = byId.get(entry.parentEventId);
      if (!parent) throw new Error("missing parentEventId");
      if (!hasValidParent(entry, parent, progress))
        throw new Error("invalid parentEventId");
    }
    if (
      "visualEcho" in entry ||
      entry.kind === "present.dais_repaired" ||
      entry.kind === "present.day"
    ) {
      const kind = entry.kind;
      if (!kind.startsWith(`${progress.activeForm.era}.`))
        throw new Error("wrong era");
      if (kind !== "present.day" && events.some((e) => e.kind === kind))
        throw new Error("already completed");
      if (
        kind === "present.landmark_built_or_repaired" &&
        !events.some((e) => e.kind === "past.knowledge_discovered")
      )
        throw new Error("missing blueprint");
    }
    const event = immutable(entry);
    progress = advance(progress, event);
    events.push(event);
    byId.set(event.eventId, event);
    seen.set(event.commandId, event);
  }
  if (events.length === world.events.length) return world;
  return new VerifiedJournal(
    token,
    world.worldId,
    Object.freeze(events),
    progress === progressOf(world) ? progress : immutable(progress),
  );
}
export function dispatch(world: Journal, commands: readonly Command[]) {
  return append(world, commands, "commands");
}
export function restoreJournal(
  worldId: string,
  events: readonly unknown[],
  _device?: DeviceProgress,
) {
  // A committed journey records a choice already made on this world.
  return append(newWorld(worldId), events, "events");
}

export function commitDescent(
  world: Journal,
  request: Descent,
  device: DeviceProgress,
  resumesPast?: (form: Past) => boolean,
) {
  // A retry refers to the original command, even after the world clock advances.
  const prior = verifiedEvents(world).find((e) => e.commandId === request.txId);
  if (prior) {
    if (!("request" in prior) || !sameData(prior.request, request))
      throw new Error("commandId conflict");
    return world;
  }
  validateRequest(request, device, resumesPast);
  const seq = world.events.length + 1;
  return append(
    world,
    [
      {
        worldId: world.worldId,
        seq,
        eventId: `e:${seq}`,
        presentDay: world.events.at(-1)?.presentDay ?? 1,
        commandId: request.txId,
        kind: `${request.route.activeForm.era}.descent`,
        request,
      },
    ],
    "events",
  );
}
export function expandSlots(
  world: Journal,
  commandId: string,
  capacity: 2 | 3,
) {
  const prior = verifiedEvents(world).find((e) => e.commandId === commandId);
  if (prior) {
    if (prior.kind !== "present.expand" || prior.capacity !== capacity)
      throw new Error("commandId conflict");
    return world;
  }
  const seq = world.events.length + 1;
  return append(
    world,
    [
      {
        worldId: world.worldId,
        seq,
        eventId: `e:${seq}`,
        presentDay: world.events.at(-1)?.presentDay ?? 1,
        commandId,
        kind: "present.expand",
        capacity,
      },
    ],
    "events",
  );
}
