import {
  type Journal,
  type Progress,
  type Settlement,
  commitDescent,
  newWorld,
  progressOf,
  restoreJournal,
} from "./events";
import { fields, id, immutable, sameData } from "./records";
import { availableSlot } from "./relics";
import type { Descent, DeviceProgress } from "./types";
import { validateRequest } from "./validate";

export type { Descent } from "./types";
export type { Settlement } from "./events";

const issued = Symbol("issued machine");
type Boundary = "PREPARE" | "STAGE" | "COMMIT";
type Step =
  | { phase: "IDLE" | "ACTIVE" }
  | { phase: Boundary; pending: Descent }
  | { phase: "RECOVERING"; resume: Boundary; pending: Descent };
export type Machine = Readonly<Step & Progress & { journal: Journal }>;
export type Signal =
  | { type: "prepare"; request: Descent }
  | {
      type:
        | "stage"
        | "commit"
        | "activate"
        | "interrupt"
        | "recover"
        | "abort"
        | "replay";
      txId: string;
    };
type Result = { state: Machine; receipt?: Settlement };

function at(journal: Journal, step: Step): Machine {
  const state = { journal, ...progressOf(journal), ...step };
  // Spreads and JSON round-trips must not carry the proof into a modified state.
  Object.defineProperty(state, issued, { value: state });
  return Object.freeze(state);
}
export function initialMachine(
  journal: Journal = newWorld("default"),
): Machine {
  return at(journal, {
    phase: progressOf(journal).receipts.length ? "ACTIVE" : "IDLE",
  });
}
function preflight(journal: Journal, request: Descent) {
  const progress = progressOf(journal);
  if (!sameData(progress.activeForm, request.route.activeForm))
    throw new Error("invalid origin");
  if (journal.events.some((e) => e.commandId === request.txId))
    throw new Error("txId conflict");
  if (request.relic) availableSlot(progress.relics, request.relic);
}

// A JSON round-trip removes the private journal proof. Rebuild before trusting any cache.
export function restoreMachine(
  worldId: string,
  raw: unknown,
  device: DeviceProgress,
): Machine {
  fields(raw, "journal activeForm receipts relics phase pending resume");
  fields(raw.journal, "worldId events");
  if (raw.journal.worldId !== worldId || !Array.isArray(raw.journal.events))
    throw new Error("wrong world");
  const journal = restoreJournal(worldId, raw.journal.events, device);
  const base = initialMachine(journal);
  let next = base;
  if (raw.phase !== "IDLE" && raw.phase !== "ACTIVE") {
    const boundary = raw.phase === "RECOVERING" ? raw.resume : raw.phase;
    if (boundary !== "PREPARE" && boundary !== "STAGE" && boundary !== "COMMIT")
      throw new Error("invalid recovery boundary");
    validateRequest(raw.pending, device);
    const pending = immutable(raw.pending);
    if (boundary === "COMMIT") {
      const last = journal.events.at(-1);
      if (!last || !("request" in last) || !sameData(last.request, pending))
        throw new Error("missing commit evidence");
    } else preflight(journal, pending);
    next = at(
      journal,
      raw.phase === "RECOVERING"
        ? { phase: "RECOVERING", resume: boundary, pending }
        : { phase: boundary, pending },
    );
  }
  if (!sameData(raw, next)) throw new Error("inconsistent checkpoint");
  return next;
}

export function transition(
  state: Machine,
  signal: Signal,
  device: DeviceProgress,
): Result {
  if (Reflect.get(state, issued) !== state)
    throw new Error("inconsistent checkpoint");
  const txId = signal.type === "prepare" ? signal.request.txId : signal.txId;
  id(txId);
  const prior = state.receipts.find((r) => r.request.txId === txId);
  if (signal.type === "replay") {
    if (!prior) throw new Error("unknown settlement");
    return { state, receipt: prior };
  }
  if (signal.type === "prepare") {
    const request = signal.request;
    validateRequest(request, device);
    if (prior) {
      if (!sameData(request, prior.request)) throw new Error("txId conflict");
      return { state, receipt: prior };
    }
    if ("pending" in state) throw new Error("pending descent");
    preflight(state.journal, request);
    return {
      state: at(state.journal, {
        phase: "PREPARE",
        pending: immutable(request),
      }),
    };
  }
  if (!("pending" in state) || state.pending.txId !== txId)
    throw new Error("no matching descent");
  const { journal, pending } = state;
  const boundary = state.phase === "RECOVERING" ? state.resume : state.phase;
  if (signal.type === "abort" && boundary !== "COMMIT" && !prior)
    return { state: initialMachine(journal) };
  if (signal.type === "interrupt" && state.phase !== "RECOVERING")
    return {
      state: at(journal, { phase: "RECOVERING", resume: state.phase, pending }),
    };
  if (signal.type === "recover" && state.phase === "RECOVERING") {
    if (
      (boundary === "COMMIT") !== Boolean(prior) ||
      (prior && !sameData(prior.request, pending))
    )
      throw new Error("missing commit evidence");
    return { state: at(journal, { phase: boundary, pending }) };
  }
  if (signal.type === "stage" && state.phase === "PREPARE")
    return { state: at(journal, { phase: "STAGE", pending }) };
  if (signal.type === "commit" && state.phase === "STAGE" && !prior) {
    const next = commitDescent(journal, pending, device);
    const committed = at(next, { phase: "COMMIT", pending });
    const receipt = committed.receipts.at(-1);
    if (receipt?.request.txId !== txId)
      throw new Error("missing commit evidence");
    return { state: committed, receipt };
  }
  if (
    signal.type === "activate" &&
    state.phase === "COMMIT" &&
    prior &&
    sameData(prior.request, pending)
  )
    return { state: at(journal, { phase: "ACTIVE" }) };
  throw new Error("invalid transition");
}
