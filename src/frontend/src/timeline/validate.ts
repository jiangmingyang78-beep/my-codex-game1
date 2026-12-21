import heroes from "../data/heroes.json";
import type {
  CausalEvent,
  Command,
  Descent,
  DeviceProgress,
  Form,
  Past,
  Route,
} from "./types";

import { fields, id, integer, keys, record } from "./records";
import { validateRelicAction } from "./relics";
export { fields, id, integer } from "./records";

function validateForm(value: unknown): asserts value is Form {
  record(value);
  keys(value, value.era === "past" ? "era kind heroId" : "era kind");
  if (value.era === "future" && value.kind === "deer") return;
  if (value.era === "present" && value.kind === "survivor") return;
  if (value.era === "past" && value.kind === "hero") {
    if (heroes.heroes.some((hero) => hero.id === value.heroId)) return;
    throw new Error("unknown hero");
  }
  throw new Error("invalid form");
}

export function requireUnlockedHero(
  form: Form,
  device: DeviceProgress,
  resumesPast?: (form: Past) => boolean,
) {
  if (form.era !== "past") return;
  const hero = heroes.heroes.find(({ id }) => id === form.heroId);
  if (
    !hero ||
    (hero.unlock.type !== "default" &&
      !device.unlockedHeroes.includes(form.heroId) &&
      !resumesPast?.(form))
  )
    throw new Error("unknown or locked hero");
}

export function validateRoute(
  value: unknown,
  device?: DeviceProgress,
): asserts value is Route {
  fields(value, "activeForm targetForm");
  validateForm(value.activeForm);
  validateForm(value.targetForm);
  if (
    (value.activeForm.era === "present") ===
    (value.targetForm.era === "present")
  )
    throw new Error("invalid route");
  if (device) {
    requireUnlockedHero(value.activeForm, device);
    requireUnlockedHero(value.targetForm, device);
  }
}

export function validateRequest(
  value: unknown,
  device?: DeviceProgress,
  resumesPast?: (form: Past) => boolean,
): asserts value is Descent {
  fields(value, "txId route relic");
  id(value.txId);
  validateRoute(value.route);
  if (device) requireUnlockedHero(value.route.targetForm, device, resumesPast);
  if ("relic" in value) {
    validateRelicAction(value.relic);
    if (value.relic.txId !== value.txId) throw new Error("txId mismatch");
  }
}

function action(value: Record<string, unknown>, event: boolean) {
  id(value.worldId);
  id(value.commandId);
  integer(value.presentDay);
  const base = "worldId commandId presentDay kind eventId seq";
  if (event && value.kind === "present.expand") {
    keys(value, `${base} capacity`);
    integer(value.capacity, 2, 3);
    return;
  }
  if (
    event &&
    typeof value.kind === "string" &&
    value.kind.endsWith(".descent")
  ) {
    keys(value, `${base} request`);
    validateRequest(value.request);
    if (
      value.kind !== `${value.request.route.activeForm.era}.descent` ||
      value.request.txId !== value.commandId
    )
      throw new Error("inconsistent transfer");
    return;
  }
  const common = `worldId commandId presentDay zone parentEventId timestamp${event ? " seq eventId" : ""}`;
  if (value.zone !== "valley" && value.zone !== "ridge")
    throw new Error("invalid zone");
  if ("parentEventId" in value) id(value.parentEventId);
  if ("timestamp" in value) integer(value.timestamp, 0);
  switch (value.kind) {
    case "past.silt_cleared":
    case "past.wick_lit":
    case "present.route_started":
    case "present.wick_confirmed":
      id(value.parentEventId);
      if (!/^mech:[a-zA-Z0-9][a-zA-Z0-9._:-]*:0$/.test(value.commandId))
        throw new Error("invalid intent identity");
      keys(value, `${common.replace(" timestamp", "")} kind`);
      if (value.zone !== "valley") throw new Error("invalid anchor");
      break;
    case "present.dais_repaired":
    case "present.day":
      keys(value, `${common} kind`);
      if (value.zone !== "valley") throw new Error("invalid camp");
      break;
    case "past.knowledge_discovered":
    case "present.landmark_built_or_repaired": {
      const past = value.kind === "past.knowledge_discovered";
      keys(
        value,
        `${common} kind visualEcho ${past ? "knowledgeId" : "landmark"}`,
      );
      fields(value.visualEcho, "canal");
      if (
        value.zone !== "valley" ||
        (past ? value.knowledgeId !== "sluice" : value.landmark !== "canal") ||
        value.visualEcho.canal !== (past ? "damaged" : "restored")
      )
        throw new Error("invalid sluice echo");
      break;
    }
    case "present.fell":
    case "present.replant":
      keys(value, `${common} kind amount`);
      integer(value.amount, 1, 100);
      break;
    case "past.repair":
    case "future.observe":
      keys(value, `${common} kind landmark`);
      if (value.landmark !== "canal" && value.landmark !== "grove")
        throw new Error("invalid landmark");
      break;
    default:
      throw new Error("invalid kind");
  }
}
export function validateCommand(value: unknown): asserts value is Command {
  record(value);
  action(value, false);
}
export function validateEvent(value: unknown): asserts value is CausalEvent {
  record(value);
  integer(value.seq);
  if (value.eventId !== `e:${value.seq}`) throw new Error("invalid eventId");
  action(value, true);
}
