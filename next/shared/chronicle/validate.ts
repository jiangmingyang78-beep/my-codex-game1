import {
  type AppendResult,
  type ChronicleBody,
  type ChronicleDraft,
  type ChronicleEvent,
  REGION,
} from "../contracts";
import { hashString } from "../rng";

type Check = (value: unknown) => boolean;
type Shape = Readonly<Record<string, Check>>;

const WORLD_ID = /^[0-9a-f]{32}$/;
const ID = /^[a-z0-9_:-]{1,64}$/;

function matches(pattern: RegExp, value: unknown): boolean {
  return typeof value === "string" && pattern.test(value);
}

export const isWorldId = (value: unknown): boolean => matches(WORLD_ID, value);

const id: Check = (value) => matches(ID, value);
const count: Check = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
const whole: Check = (value) => Number.isSafeInteger(value) && (value as number) >= 0;
const flag: Check = (value) => typeof value === "boolean";
const key: Check = (value) => typeof value === "string" && value.length >= 1 && value.length <= 120;
const oneOf =
  (...options: readonly string[]): Check =>
  (value) =>
    typeof value === "string" && options.includes(value);

/** A plain object with exactly these own string keys, each passing its check. */
function hasShape(value: unknown, shape: Shape): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const keys = Reflect.ownKeys(value);
  return (
    keys.length === Object.keys(shape).length &&
    // A non-enumerable field would pass the checks and then be lost when stored.
    Object.keys(value).length === keys.length &&
    keys.every(
      (name) =>
        typeof name === "string" &&
        Object.hasOwn(shape, name) &&
        shape[name]?.((value as Record<string, unknown>)[name]) === true,
    )
  );
}

const inRegion =
  (origin: number): Check =>
  (value) =>
    Number.isInteger(value) && (value as number) >= origin && (value as number) < origin + REGION.size;

const cell: Check = (value) => hasShape(value, { x: inRegion(REGION.x), y: inRegion(REGION.y) });

type BodyType = ChronicleBody["type"];
type Fields<T extends BodyType> = Record<Exclude<keyof Extract<ChronicleBody, { type: T }>, "type">, Check>;

const BODY_FIELDS: { readonly [T in BodyType]: Fields<T> } = {
  "past.run_ended": { heroId: id, seconds: count, felled: count },
  "past.knowledge_found": { knowledgeId: id },
  "past.relic_recovered": { relicId: id },
  "past.name_recorded": { nameId: id },
  "present.canal_set": { route: oneOf("mill", "shared", "grove") },
  "present.mill_set": { use: oneOf("idle", "seasonal", "constant") },
  "present.grove_set": { care: oneOf("felled", "thinned", "kept", "replanted") },
  "present.hearth_set": { use: oneOf("low", "steady", "high") },
  "present.structure_set": { structureId: id, kind: id, cell, standing: flag },
  "future.site_read": { siteId: id },
  "future.long_cold_passed": { speciesId: id, generation: count },
};

const body: Check = (value) => {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  if (typeof type !== "string" || !Object.hasOwn(BODY_FIELDS, type)) return false;
  return hasShape(value, { type: oneOf(type), ...BODY_FIELDS[type as BodyType] });
};

const DRAFT: Shape = { key, at: whole, body };

export const isDraft = (value: unknown): value is ChronicleDraft => hasShape(value, DRAFT);

export function serializeRecord(worldId: string, events: readonly ChronicleEvent[]): string {
  return JSON.stringify({ v: 1, worldId, checksum: hashString(JSON.stringify(events)), events });
}

export type ParsedRecord =
  | { ok: true; events: ChronicleEvent[] }
  | { ok: false; detail: string };

/** Reads stored text without ever repairing it. */
export function parseRecord(worldId: string, text: string): ParsedRecord {
  const corrupt = (detail: string): ParsedRecord => ({ ok: false, detail });
  let record: unknown;
  try {
    record = JSON.parse(text);
  } catch (error) {
    return corrupt(`not JSON: ${String(error)}`);
  }
  const envelope: Shape = {
    v: (value) => value === 1,
    worldId: (value) => value === worldId,
    checksum: whole,
    events: Array.isArray,
  };
  if (!hasShape(record, envelope)) return corrupt("wrong version, world or record fields");
  const { checksum, events } = record as { checksum: number; events: unknown[] };
  if (checksum !== hashString(JSON.stringify(events))) return corrupt("checksum does not match");

  const keys = new Set<string>();
  for (const [seq, event] of events.entries()) {
    const shape: Shape = {
      ...DRAFT,
      v: (value) => value === 1,
      seq: (value) => value === seq,
      worldId: (value) => value === worldId,
    };
    if (!hasShape(event, shape)) return corrupt(`event ${seq} is invalid or out of sequence`);
    const eventKey = (event as ChronicleEvent).key;
    if (keys.has(eventKey)) return corrupt(`event ${seq} repeats key ${eventKey}`);
    keys.add(eventKey);
  }
  return { ok: true, events: events as ChronicleEvent[] };
}

export type AppendFailure = Extract<AppendResult, { ok: false }>;

export function failure(reason: AppendFailure["reason"], detail: string): AppendFailure {
  return { ok: false, reason, detail };
}
