/**
 * Shared contracts for the three eras. Only an integrator changes this file.
 * No engine, DOM or storage imports are allowed here.
 */

export type Era = "past" | "present" | "future";

// ---------------------------------------------------------------- Atlas

export const ATLAS = { seed: 6047, width: 448, height: 324 } as const;

/** The square, in atlas cells, that Past and Present both take place in. */
export const REGION = { x: 324, y: 144, size: 64 } as const;

/** Past tiles per atlas cell, Present blocks per atlas cell, atlas cells per hex. */
export const SCALE = { pastTiles: 3, presentBlocks: 2, cellsPerHex: 2 } as const;

/** Integer atlas cell. x grows east, y grows south. */
export type Cell = Readonly<{ x: number; y: number }>;

export const Surface = { Land: 0, Fresh: 1, Sea: 2 } as const;
export type Surface = (typeof Surface)[keyof typeof Surface];

export const Biome = {
  Meadow: 0,
  Broadleaf: 1,
  Savanna: 2,
  Dune: 3,
  RedRock: 4,
  Conifer: 5,
  Snow: 6,
  Alpine: 7,
  Wetland: 8,
  Beach: 9,
  Palm: 10,
  Oasis: 11,
  Water: 12,
} as const;
export type Biome = (typeof Biome)[keyof typeof Biome];

/** Row-major arrays of ATLAS.width * ATLAS.height. Treat as read-only. */
export interface Atlas {
  readonly heightCm: Int16Array;
  readonly biome: Uint8Array;
  readonly surface: Uint8Array;
  /** Tree cover, 0 to 255. */
  readonly tree: Uint8Array;
}

/** Every landmark is on dry land and keeps this cell in all three eras. */
export const LANDMARKS = {
  camp: { x: 346, y: 180 },
  dais: { x: 350, y: 182 },
  sluice: { x: 346, y: 172 },
  mill: { x: 356, y: 176 },
  lighthouse: { x: 382, y: 172 },
  ancient_tree: { x: 342, y: 192 },
  relay_fire: { x: 362, y: 182 },
  stele: { x: 334, y: 174 },
} as const satisfies Record<string, Cell>;
export type LandmarkId = keyof typeof LANDMARKS;

// ------------------------------------------------------------ Chronicle

export type CanalRoute = "mill" | "shared" | "grove";
export type MillUse = "idle" | "seasonal" | "constant";
export type GroveCare = "felled" | "thinned" | "kept" | "replanted";
export type HearthUse = "low" | "steady" | "high";

/**
 * Everything one era may tell another. Past events add knowledge and traces
 * and can never change what the Present chose or how history ended.
 */
export type ChronicleBody =
  | { type: "past.run_ended"; heroId: string; seconds: number; felled: number }
  | { type: "past.knowledge_found"; knowledgeId: string }
  | { type: "past.relic_recovered"; relicId: string }
  | { type: "past.name_recorded"; nameId: string }
  | { type: "present.canal_set"; route: CanalRoute }
  | { type: "present.mill_set"; use: MillUse }
  | { type: "present.grove_set"; care: GroveCare }
  | { type: "present.hearth_set"; use: HearthUse }
  | {
      type: "present.structure_set";
      structureId: string;
      kind: string;
      cell: Cell;
      standing: boolean;
    }
  /** Append only when the player actually inspected the site. */
  | { type: "future.site_read"; siteId: string }
  | { type: "future.long_cold_passed"; speciesId: string; generation: number };

/** What a simulation emits. `key` is stable across retries of the same act. */
export type ChronicleDraft = Readonly<{
  key: string;
  /** Era-local clock. Past: run number. Present and Future: day number. */
  at: number;
  body: ChronicleBody;
}>;

export type ChronicleEvent = ChronicleDraft &
  Readonly<{ v: 1; seq: number; worldId: string }>;

/** Read model rebuilt from events. Contains no score or judgement. */
export interface WorldFacts {
  readonly runs: number;
  readonly knowledge: readonly string[];
  readonly relics: readonly string[];
  readonly names: readonly string[];
  /** null means the player has not chosen yet. */
  readonly canal: CanalRoute | null;
  readonly mill: MillUse | null;
  readonly grove: GroveCare | null;
  readonly hearth: HearthUse | null;
  /** Standing structures only. */
  readonly structures: readonly Readonly<{
    structureId: string;
    kind: string;
    cell: Cell;
  }>[];
  readonly sitesRead: readonly string[];
  readonly longColdsPassed: number;
}

export type AppendResult =
  | { ok: true; added: number }
  | {
      ok: false;
      reason: "invalid" | "key_conflict" | "stale" | "corrupt" | "unavailable";
      detail: string;
    };

export type LoadResult =
  | { ok: true; events: readonly ChronicleEvent[]; facts: WorldFacts }
  | {
      ok: false;
      reason: "invalid" | "corrupt" | "unavailable";
      detail: string;
      raw: string | null;
    };

export interface Chronicle {
  load(worldId: string): Promise<LoadResult>;
  /**
   * All drafts are stored or none are. An identical retry adds nothing.
   * A "stale" result stored nothing: the caller must retry the whole batch,
   * never drop the events.
   */
  append(worldId: string, drafts: readonly ChronicleDraft[]): Promise<AppendResult>;
}

// -------------------------------------------------------------- Storage

/** All keys start with this. A StoragePort never reads, writes or clears any other key. */
export const STORAGE_PREFIX = "emberwood:next:";

export type StoredRecord = Readonly<{ rev: number; text: string }>;

/** There is deliberately no delete. */
export interface StoragePort {
  read(key: string): Promise<StoredRecord | null>;
  /**
   * Atomic compare-and-set. `expectedRev` is null for a new key.
   * "stale" means another tab wrote first and nothing was changed.
   */
  write(key: string, text: string, expectedRev: number | null): Promise<"ok" | "stale">;
}

// ----------------------------------------------------------- Simulation

/**
 * State must survive structuredClone and hold its own random state.
 * The same seed, facts, commands and dt sequence always give the same result.
 */
export interface EraSim<State, Command> {
  create(seed: number, facts: WorldFacts): State;
  /** Mutates `state`. `dt` is seconds and is fixed by the caller. */
  step(state: State, commands: readonly Command[], dt: number): readonly ChronicleDraft[];
}
