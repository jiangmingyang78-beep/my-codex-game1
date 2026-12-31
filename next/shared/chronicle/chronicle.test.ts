import { beforeEach, describe, expect, it } from "vitest";
import {
  type ChronicleBody,
  type ChronicleDraft,
  STORAGE_PREFIX,
  type StoragePort,
  type WorldFacts,
} from "../contracts";
import { createRng, hashString } from "../rng";
import { chronicleKey, createChronicle } from "./chronicle";
import { createMemoryStorage } from "./memoryStorage";
import { project } from "./project";

const WORLD = "0123456789abcdef0123456789abcdef";
const OTHER_WORLD = "fedcba9876543210fedcba9876543210";

const draft = (key: string, body: ChronicleBody, at = 1): ChronicleDraft => ({ key, at, body });

const found = (key: string, knowledgeId = key): ChronicleDraft =>
  draft(key, { type: "past.knowledge_found", knowledgeId });

const structure = (
  key: string,
  structureId: string,
  standing: boolean,
  kind = "house",
  x = 330,
): ChronicleDraft => draft(key, { type: "present.structure_set", structureId, kind, cell: { x, y: 150 }, standing });

const SAMPLE: readonly ChronicleDraft[] = [
  draft("run:1", { type: "past.run_ended", heroId: "lin_tinder", seconds: 61.5, felled: 20 }),
  found("know:1", "sluice_plan"),
  draft("relic:1", { type: "past.relic_recovered", relicId: "gauge" }),
  draft("name:1", { type: "past.name_recorded", nameId: "watch:ada" }),
  draft("canal:1", { type: "present.canal_set", route: "mill" }),
  draft("canal:2", { type: "present.canal_set", route: "shared" }, 2),
  draft("mill:1", { type: "present.mill_set", use: "seasonal" }),
  draft("grove:1", { type: "present.grove_set", care: "replanted" }),
  draft("hearth:1", { type: "present.hearth_set", use: "low" }),
  structure("build:1", "home", true),
  draft("site:1", { type: "future.site_read", siteId: "lighthouse" }),
  draft("cold:1", { type: "future.long_cold_passed", speciesId: "deer", generation: 3 }),
];

/** Counts every call and can force the first `stale` writes to lose. */
function counting(inner: StoragePort = createMemoryStorage(), stale = 0) {
  const calls = { read: 0, write: 0 };
  const storage: StoragePort = {
    read: (key) => {
      calls.read++;
      return inner.read(key);
    },
    write: async (key, text, rev) => {
      calls.write++;
      return calls.write <= stale ? "stale" : inner.write(key, text, rev);
    },
  };
  return { storage, calls };
}

const KEY = chronicleKey(WORLD);

let storage: StoragePort;
beforeEach(() => {
  storage = createMemoryStorage();
});

async function loaded(worldId = WORLD) {
  const result = await createChronicle(storage).load(worldId);
  if (!result.ok) throw new Error(`load failed: ${result.reason} ${result.detail}`);
  return result;
}

const append = (drafts: readonly ChronicleDraft[], port = storage) => createChronicle(port).append(WORLD, drafts);

describe("load and append", () => {
  it("loads a world that was never written as empty", async () => {
    const result = await loaded();
    expect(result.events).toEqual([]);
    expect(result.facts).toEqual(project([]));
    expect(await storage.read(KEY)).toBeNull();
  });

  it("gives the same facts after reload as projecting in memory", async () => {
    expect(await append(SAMPLE)).toEqual({ ok: true, added: SAMPLE.length });
    const result = await loaded();
    expect(result.facts).toEqual(project(SAMPLE));
    expect(result.events.map((event) => [event.v, event.seq, event.worldId, event.key])).toEqual(
      SAMPLE.map((entry, seq) => [1, seq, WORLD, entry.key]),
    );
  });

  it("stores under the prefixed key in the documented form", async () => {
    await append([found("a")]);
    expect(KEY).toBe(`${STORAGE_PREFIX}chronicle:${WORLD}`);
    const record = JSON.parse((await storage.read(KEY))?.text ?? "");
    expect(Object.keys(record)).toEqual(["v", "worldId", "checksum", "events"]);
    expect(record.checksum).toBe(hashString(JSON.stringify(record.events)));
  });

  it("keeps worlds apart", async () => {
    await append([found("a")]);
    expect((await loaded(OTHER_WORLD)).events).toEqual([]);
  });

  it("ignores changes a caller makes after calling append", async () => {
    const entry = { key: "a", at: 1, body: { type: "past.knowledge_found" as const, knowledgeId: "first" } };
    const pending = append([entry]);
    entry.body.knowledgeId = "NOT AN ID";
    await pending;
    expect((await loaded()).facts.knowledge).toEqual(["first"]);
  });

  it("rejects a getter draft whose serialized value differs from the validated one", async () => {
    let reads = 0;
    const entry = {
      key: "a",
      at: 1,
      body: {
        type: "past.knowledge_found" as const,
        get knowledgeId() {
          reads++;
          return reads === 1 ? "good_id" : "BAD ID!!";
        },
      },
    };
    const { storage: counted, calls } = counting(storage);
    expect(await append([entry], counted)).toMatchObject({ ok: false, reason: "invalid" });
    expect(calls.write).toBe(0);
    expect((await loaded()).events).toEqual([]);
  });
});

describe("repeats and conflicts", () => {
  it("adds nothing and writes nothing for an identical retry", async () => {
    await append(SAMPLE);
    const before = await storage.read(KEY);
    const { storage: counted, calls } = counting(storage);
    expect(await append(SAMPLE, counted)).toEqual({ ok: true, added: 0 });
    expect(calls.write).toBe(0);
    expect(await storage.read(KEY)).toEqual(before);
  });

  it("ignores property order", async () => {
    await append([structure("s", "home", true)]);
    const reordered: ChronicleDraft = {
      body: {
        standing: true,
        cell: { y: 150, x: 330 },
        kind: "house",
        structureId: "home",
        type: "present.structure_set",
      },
      at: 1,
      key: "s",
    };
    expect(await append([reordered])).toEqual({ ok: true, added: 0 });
  });

  it.each([
    ["a different body", found("a", "other")],
    ["a different time", { ...found("a"), at: 2 }],
  ])("rejects the whole batch for %s under a used key", async (_, clash) => {
    await append([found("a")]);
    const before = await storage.read(KEY);
    expect(await append([found("b"), clash])).toMatchObject({ ok: false, reason: "key_conflict" });
    expect(await storage.read(KEY)).toEqual(before);
  });

  it("applies the same rule inside one batch", async () => {
    expect(await append([found("a"), found("a")])).toEqual({ ok: true, added: 1 });
    expect(await append([found("b"), found("b", "other")])).toMatchObject({ ok: false, reason: "key_conflict" });
    expect((await loaded()).events.map((event) => event.key)).toEqual(["a"]);
  });
});

const BUILD = {
  type: "present.structure_set",
  structureId: "h",
  kind: "house",
  cell: { x: 330, y: 150 },
  standing: true,
};
const RUN = { type: "past.run_ended", heroId: "a", seconds: 1, felled: 0 };
const bad = (body: unknown, extra: object = {}) => ({ key: "bad", at: 1, body, ...extra });

describe("bad drafts", () => {
  it.each<[string, unknown]>([
    ["a wrong type", bad({ type: "past.knowledge_found", knowledgeId: 7 })],
    ["an unknown event type", bad({ type: "past.unknown" })],
    ["an inherited name as event type", bad({ type: "toString" })],
    ["an extra body field", bad({ type: "past.knowledge_found", knowledgeId: "a", score: 1 })],
    ["an extra draft field", bad(found("x").body, { seq: 0 })],
    ["a missing body field", bad({ type: "past.run_ended", heroId: "a", seconds: 1 })],
    ["a missing key", { at: 1, body: found("x").body }],
    ["NaN", bad({ ...RUN, seconds: Number.NaN })],
    ["an infinite count", bad({ ...RUN, seconds: Number.POSITIVE_INFINITY })],
    ["a negative count", bad({ ...RUN, felled: -1 })],
    ["a fractional time", { ...found("x"), at: 1.5 }],
    ["a negative time", { ...found("x"), at: -1 }],
    ["an empty key", { ...found("x"), key: "" }],
    ["a key of 121 characters", { ...found("x"), key: "k".repeat(121) }],
    ["an uppercase ID", bad({ type: "past.knowledge_found", knowledgeId: "Plan" })],
    ["an ID with a trailing newline", bad({ type: "past.knowledge_found", knowledgeId: "plan\n" })],
    ["an ID of 65 characters", bad({ type: "past.knowledge_found", knowledgeId: "a".repeat(65) })],
    ["an unknown choice", bad({ type: "present.canal_set", route: "sea" })],
    ["a cell west of the region", bad({ ...BUILD, cell: { x: 323, y: 150 } })],
    ["a cell south of the region", bad({ ...BUILD, cell: { x: 330, y: 208 } })],
    ["a fractional cell", bad({ ...BUILD, cell: { x: 330.5, y: 150 } })],
    ["an extra cell field", bad({ ...BUILD, cell: { x: 330, y: 150, z: 0 } })],
    ["a non-boolean flag", bad({ ...BUILD, standing: "yes" })],
    ["a class instance", bad(new Date(0))],
    ["a hidden field", Object.defineProperty({ key: "h", body: found("h").body }, "at", { value: 1 })],
    ["null", null],
    ["undefined", undefined],
  ])("changes nothing for %s", async (_, entry) => {
    await append([found("first")]);
    const before = await storage.read(KEY);
    const result = await append([found("good"), entry as ChronicleDraft]);
    expect(result).toMatchObject({ ok: false, reason: "invalid" });
    expect(await storage.read(KEY)).toEqual(before);
  });

  it("accepts the edges of the allowed ranges", async () => {
    const corner: ChronicleBody = { ...BUILD, type: "present.structure_set", cell: { x: 387, y: 207 } };
    const edges = [
      structure("a".repeat(120), "a".repeat(64), true, "house", 324),
      { key: "z", at: 0, body: corner },
    ];
    expect(await append(edges)).toEqual({ ok: true, added: 2 });
  });
});

describe("damaged data", () => {
  type Record_ = {
    v: number;
    worldId: string;
    checksum: number;
    note?: string;
    events: { v: number; seq: number; key: string; worldId: string; body: Record<string, unknown> }[];
  };

  /** Edits the record and, unless told otherwise, gives it a matching checksum. */
  function edit(text: string, change: (record: Record_) => void, rehash = true): string {
    const record = JSON.parse(text) as Record_;
    change(record);
    if (rehash) record.checksum = hashString(JSON.stringify(record.events));
    return JSON.stringify(record);
  }

  const event = (record: Record_, index: number) => record.events[index]!;

  it.each<[string, (text: string) => string]>([
    ["a changed character", (text) => text.replace('"knowledgeId":"a"', '"knowledgeId":"c"')],
    ["a wrong checksum", (text) => edit(text, (r) => r.checksum++, false)],
    ["a sequence gap", (text) => edit(text, (r) => (event(r, 1).seq = 2))],
    ["a duplicate key", (text) => edit(text, (r) => (event(r, 1).key = "a"))],
    ["a wrong world", (text) => edit(text, (r) => (r.worldId = OTHER_WORLD))],
    ["an event from another world", (text) => edit(text, (r) => (event(r, 0).worldId = OTHER_WORLD))],
    ["an unknown record version", (text) => edit(text, (r) => (r.v = 2))],
    ["an unknown event version", (text) => edit(text, (r) => (event(r, 0).v = 2))],
    ["an invalid event", (text) => edit(text, (r) => (event(r, 0).body.extra = 1))],
    ["an extra record field", (text) => edit(text, (r) => (r.note = "x"))],
    ["invalid JSON", (text) => text.slice(0, -1)],
    ["empty text", () => ""],
    ["a JSON array", () => "[]"],
  ])("reports %s as corrupt and leaves it untouched", async (_, damage) => {
    await append([found("a"), found("b")]);
    const good = await storage.read(KEY);
    const damaged = damage(good?.text ?? "");
    expect(damaged).not.toBe(good?.text);
    expect(await storage.write(KEY, damaged, good?.rev ?? null)).toBe("ok");
    const before = await storage.read(KEY);
    const { storage: counted, calls } = counting(storage);
    const chronicle = createChronicle(counted);
    expect(await chronicle.load(WORLD)).toMatchObject({ ok: false, reason: "corrupt", raw: damaged });
    expect(await chronicle.append(WORLD, [found("c")])).toMatchObject({ ok: false, reason: "corrupt" });
    expect(calls.write).toBe(0);
    expect(await storage.read(KEY)).toEqual(before);
  });
});

describe("world IDs", () => {
  it.each([
    ["empty", ""],
    ["31 characters", WORLD.slice(1)],
    ["33 characters", `${WORLD}0`],
    ["uppercase", WORLD.toUpperCase()],
    ["a non-hex letter", `g${WORLD.slice(1)}`],
    ["a leading space", ` ${WORLD.slice(1)}`],
    ["a trailing newline", `${WORLD}\n`],
    ["a full storage key", KEY],
  ])("rejects %s without touching storage", async (_, worldId) => {
    const { storage: counted, calls } = counting();
    const chronicle = createChronicle(counted);
    expect(await chronicle.load(worldId)).toMatchObject({ ok: false, reason: "invalid", raw: null });
    expect(await chronicle.append(worldId, [found("a")])).toMatchObject({ ok: false, reason: "invalid" });
    expect(calls).toEqual({ read: 0, write: 0 });
  });
});

describe("concurrency and storage failures", () => {
  it("keeps both events when two chronicles append at once", async () => {
    const results = await Promise.all([append([found("a")]), append([found("b")])]);
    expect(results).toEqual([
      { ok: true, added: 1 },
      { ok: true, added: 1 },
    ]);
    const { events } = await loaded();
    expect(events.map((event) => event.seq)).toEqual([0, 1]);
    expect(events.map((event) => event.key).sort()).toEqual(["a", "b"]);
  });

  it("gives up after four write calls", async () => {
    const { storage: counted, calls } = counting(storage, Number.POSITIVE_INFINITY);
    expect(await append([found("a")], counted)).toMatchObject({ ok: false, reason: "stale" });
    expect(calls.write).toBe(4);
    expect(await storage.read(KEY)).toBeNull();
  });

  it("succeeds on the fourth write call", async () => {
    const { storage: counted, calls } = counting(storage, 3);
    expect(await append([found("a")], counted)).toEqual({ ok: true, added: 1 });
    expect(calls.write).toBe(4);
  });

  const broken = async (): Promise<never> => {
    throw new Error("disk gone");
  };

  it("reports a failed read as unavailable, not as an empty world", async () => {
    let writes = 0;
    const port: StoragePort = { read: broken, write: async () => (writes++, "ok") };
    expect(await createChronicle(port).load(WORLD)).toMatchObject({ ok: false, reason: "unavailable", raw: null });
    expect(await append([found("a")], port)).toMatchObject({ ok: false, reason: "unavailable" });
    expect(writes).toBe(0);
  });

  it("reports a failed write as unavailable", async () => {
    const port: StoragePort = { read: async () => null, write: broken };
    expect(await append([found("a")], port)).toMatchObject({ ok: false, reason: "unavailable" });
  });
});

describe("project", () => {
  it("starts with nothing chosen", () => {
    expect(project([])).toEqual({
      runs: 0,
      knowledge: [],
      relics: [],
      names: [],
      canal: null,
      mill: null,
      grove: null,
      hearth: null,
      structures: [],
      sitesRead: [],
      longColdsPassed: 0,
    });
  });

  it("takes the latest choice and keeps first-seen order without duplicates", () => {
    const facts = project([...SAMPLE, found("know:2", "zeta"), found("know:3", "sluice_plan")]);
    expect(facts.canal).toBe("shared");
    expect(facts.knowledge).toEqual(["sluice_plan", "zeta"]);
    expect(facts.runs).toBe(1);
    expect(facts.longColdsPassed).toBe(1);
  });

  it("orders structures by first event and keeps the latest kind and cell", () => {
    const events = [structure("1", "a", true), structure("2", "b", true), structure("3", "a", false)];
    expect(project(events).structures.map((entry) => entry.structureId)).toEqual(["b"]);
    events.push(structure("4", "a", true, "barn", 340));
    expect(project(events).structures).toEqual([
      { structureId: "a", kind: "barn", cell: { x: 340, y: 150 } },
      { structureId: "b", kind: "house", cell: { x: 330, y: 150 } },
    ]);
  });

  it("never lets Past events change Present facts, over 200 random sequences", () => {
    const rng = createRng(6047);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)] as T;
    // Past IDs deliberately reuse Present choice and structure names.
    const word = () => pick(["mill", "shared", "home", "low", "felled", "idle"]);
    const pastBody = (): ChronicleBody =>
      pick<() => ChronicleBody>([
        () => ({ type: "past.run_ended", heroId: word(), seconds: rng() * 1000, felled: Math.floor(rng() * 500) }),
        () => ({ type: "past.knowledge_found", knowledgeId: word() }),
        () => ({ type: "past.relic_recovered", relicId: word() }),
        () => ({ type: "past.name_recorded", nameId: word() }),
      ])();
    const present = (facts: WorldFacts) => [facts.canal, facts.mill, facts.grove, facts.hearth, facts.structures];

    for (let sequence = 0; sequence < 200; sequence++) {
      const past: ChronicleDraft[] = Array.from({ length: 1 + Math.floor(rng() * 20) }, (_, i) =>
        draft(`past:${sequence}:${i}`, pastBody()),
      );
      expect(present(project(past))).toEqual(present(project([])));
      expect(present(project([...SAMPLE, ...past]))).toEqual(present(project(SAMPLE)));
      expect(present(project([...past, ...SAMPLE]))).toEqual(present(project(SAMPLE)));
    }
  });
});
