export const RUN_SCHEMA_VERSION = 4;

// Bump this when a development save should start a fresh playtest generation.
const PLAYTEST_SAVE_GENERATION = 2;

export const playtestSaveGeneration =
  import.meta.env?.DEV && !import.meta.env.SSR
    ? PLAYTEST_SAVE_GENERATION
    : null;

export function scopedSaveKey(key: string): string {
  return playtestSaveGeneration === null
    ? key
    : `emberwood-playtest:v${playtestSaveGeneration}:${key}`;
}

export class SnapshotError extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

type SnapshotRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is SnapshotRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readRunVersion(value: unknown): number {
  if (value === undefined) return 1;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
    throw new SnapshotError("version_mismatch");
  if (value > RUN_SCHEMA_VERSION) throw new SnapshotError("future_version");
  return value;
}

function migrateV1(raw: SnapshotRecord): SnapshotRecord {
  const collected = Array.isArray(raw.collectedPickups)
    ? [...raw.collectedPickups]
    : [];
  if (isRecord(raw.changesByObjectId)) {
    for (const [id, change] of Object.entries(raw.changesByObjectId)) {
      if (isRecord(change) && change.loot === "picked") collected.push(id);
    }
  }
  return {
    ...raw,
    schemaVersion: 2,
    collectedPickups: collected,
  };
}

function migrateV2(raw: SnapshotRecord): SnapshotRecord {
  return { ...raw, schemaVersion: 3, heroId: "lin_tinder" };
}

const migrations: Partial<
  Record<number, (raw: SnapshotRecord) => SnapshotRecord>
> = {
  1: migrateV1,
  2: migrateV2,
  3: (raw) => ({ ...raw, schemaVersion: 4 }),
};

/** Upgrade the persisted shape before validating it against current gameplay data. */
export function migrateRunSnapshot(raw: SnapshotRecord): SnapshotRecord {
  let snapshot = raw;
  for (
    let version = readRunVersion(raw.schemaVersion);
    version < RUN_SCHEMA_VERSION;
    version++
  ) {
    const migrate = migrations[version];
    if (!migrate) throw new SnapshotError("version_mismatch");
    snapshot = migrate(snapshot);
  }
  return snapshot;
}

const encounterIdPattern = /^[a-z][a-z0-9_]*@-?\d+,-?\d+$/;

function encounterIds(
  list: unknown,
  discovered?: ReadonlySet<string>,
): Set<string> {
  const ids = new Set<string>();
  if (!Array.isArray(list)) return ids;
  for (const id of list) {
    if (
      typeof id === "string" &&
      (discovered ? discovered.has(id) : encounterIdPattern.test(id))
    ) {
      ids.add(id);
    }
  }
  return ids;
}

/** Survival worlds have independent slots. Both directions use the same JSON-safe representation. */
export function encounterProgressForSave(
  value: unknown,
): import("../systems/survival/landmarks").EncounterProgress {
  const data = isRecord(value) ? value : {};
  const discovered = encounterIds(data.discovered);
  return {
    discovered: [...discovered],
    spent: [...encounterIds(data.spent, discovered)],
  };
}
