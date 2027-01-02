import { describe, expect, it } from "vitest";
import { createChronicle } from "../../shared/chronicle/chronicle";
import { createMemoryStorage } from "../../shared/chronicle/memoryStorage";
import type {
  Chronicle,
  ChronicleDraft,
  ChronicleEvent,
  StoragePort,
} from "../../shared/contracts";
import {
  buySkill,
  learningBonus,
  nextLevel,
  ownedLevels,
  points,
  SKILLS,
  skillLevels,
} from "./learning";

const WORLD = "0123456789abcdef0123456789abcdef";

function event(seq: number, draft: ChronicleDraft): ChronicleEvent {
  return { ...draft, v: 1, seq, worldId: WORLD };
}

function run(seq: number, seconds: number, felled: number): ChronicleEvent {
  return event(seq, {
    key: `past:run:${seq + 1}:1`,
    at: seq + 1,
    body: { type: "past.run_ended", heroId: "lin_tinder", seconds, felled },
  });
}

function learned(seq: number, knowledgeId: string): ChronicleEvent {
  return event(seq, {
    key: `past:learn:${knowledgeId}`,
    at: 1,
    body: { type: "past.knowledge_found", knowledgeId },
  });
}

async function chronicleWith(drafts: ChronicleDraft[]): Promise<Chronicle> {
  const chronicle = createChronicle(createMemoryStorage());
  const appended = await chronicle.append(WORLD, drafts);
  if (!appended.ok) throw new Error(appended.detail);
  return chronicle;
}

const runDraft = (runNumber: number, seconds: number, felled: number): ChronicleDraft => ({
  key: `past:run:${runNumber}:1`,
  at: runNumber,
  body: { type: "past.run_ended", heroId: "lin_tinder", seconds, felled },
});

describe("learning data", () => {
  it("offers the five skills, each with rising costs and effects", () => {
    expect(SKILLS).toEqual(["max_hp", "attack", "area", "speed", "resistance"]);
    for (const skill of SKILLS) {
      const levels = skillLevels(skill);
      expect(levels.length).toBeGreaterThan(0);
      for (let i = 1; i < levels.length; i++) {
        expect(levels[i].cost).toBeGreaterThan(levels[i - 1].cost);
        expect(levels[i].effect).toBeGreaterThan(levels[i - 1].effect);
      }
    }
  });
});

describe("points", () => {
  it("earns floor(seconds/30) + floor(felled/100) per run and spends owned costs", () => {
    const events = [
      run(0, 95, 250), // 3 + 2 = 5
      run(1, 29, 99), // 0
      run(2, 600, 0), // 20
      learned(3, "skill:max_hp:1"), // cost 2
      learned(4, "skill:max_hp:2"), // cost 4
      learned(5, "skill:speed:1"), // cost 2
      learned(6, "some_other_knowledge"), // not a skill: no cost
    ];
    expect(points(events)).toEqual({ earned: 25, spent: 8, balance: 17 });
  });

  it("counts a repeated knowledge event once", () => {
    const events = [run(0, 300, 0), learned(1, "skill:attack:1"), learned(2, "skill:attack:1")];
    expect(points(events)).toEqual({ earned: 10, spent: 2, balance: 8 });
    expect([...ownedLevels(events, "attack")]).toEqual([1]);
  });

  it("turns owned skills into the sim bonus at the highest owned level", () => {
    const events = [
      learned(0, "skill:max_hp:1"),
      learned(1, "skill:max_hp:2"),
      learned(2, "skill:resistance:1"),
    ];
    expect(learningBonus(events)).toEqual({ maxHp: 0.2, resistance: 0.03 });
    expect(learningBonus([])).toEqual({});
  });
});

describe("buySkill", () => {
  it("buys levels in order and records the card's key, id and run number", async () => {
    const chronicle = await chronicleWith([runDraft(1, 900, 0)]); // 30 points
    const first = await buySkill(chronicle, WORLD, "max_hp", 1);
    expect(first).toMatchObject({ ok: true, skill: "max_hp", level: 1 });
    const second = await buySkill(chronicle, WORLD, "max_hp", 1);
    expect(second).toMatchObject({ ok: true, skill: "max_hp", level: 2 });

    const loaded = await chronicle.load(WORLD);
    if (!loaded.ok) throw new Error(loaded.detail);
    const buys = loaded.events.filter((e) => e.body.type === "past.knowledge_found");
    expect(buys.map((e) => [e.key, e.at, e.body])).toEqual([
      ["past:learn:skill:max_hp:1", 1, { type: "past.knowledge_found", knowledgeId: "skill:max_hp:1" }],
      ["past:learn:skill:max_hp:2", 1, { type: "past.knowledge_found", knowledgeId: "skill:max_hp:2" }],
    ]);
    expect(points(loaded.events)).toEqual({ earned: 30, spent: 6, balance: 24 });
    expect(nextLevel(loaded.events, "max_hp")).toBe(3);
  });

  it("refuses when points are too few and appends nothing", async () => {
    const chronicle = await chronicleWith([runDraft(1, 59, 0)]); // 1 point, level 1 costs 2
    const result = await buySkill(chronicle, WORLD, "attack", 1);
    expect(result).toMatchObject({ ok: false, reason: "too_few_points" });
    const loaded = await chronicle.load(WORLD);
    if (!loaded.ok) throw new Error(loaded.detail);
    expect(loaded.events).toHaveLength(1);
  });

  it("reports a failed append and stores nothing", async () => {
    const inner = createMemoryStorage();
    const failing: StoragePort = {
      read: (key) => inner.read(key),
      write: async () => {
        throw new Error("disk gone");
      },
    };
    // Seed through the inner storage so the load succeeds but the buy cannot write.
    const seeded = createChronicle(inner);
    await seeded.append(WORLD, [runDraft(1, 900, 0)]);
    const chronicle = createChronicle(failing);
    const result = await buySkill(chronicle, WORLD, "area", 1);
    expect(result).toMatchObject({ ok: false, reason: "append_failed" });
    const loaded = await seeded.load(WORLD);
    if (!loaded.ok) throw new Error(loaded.detail);
    expect(loaded.events).toHaveLength(1);
  });

  it("loads and checks again after a stale result", async () => {
    const chronicle = await chronicleWith([runDraft(1, 900, 0)]);
    let appends = 0;
    const flaky: Chronicle = {
      load: (worldId) => chronicle.load(worldId),
      append: async (worldId, drafts) => {
        appends++;
        if (appends === 1) return { ok: false, reason: "stale", detail: "another writer won" };
        return chronicle.append(worldId, drafts);
      },
    };
    const result = await buySkill(flaky, WORLD, "speed", 1);
    expect(result).toMatchObject({ ok: true, skill: "speed", level: 1 });
    expect(appends).toBe(2);
  });

  it("does not overspend when a stale retry finds the points gone", async () => {
    // 2 points: enough for one level 1. Another writer spends them first.
    const chronicle = await chronicleWith([runDraft(1, 60, 0)]);
    let appends = 0;
    const racing: Chronicle = {
      load: (worldId) => chronicle.load(worldId),
      append: async (worldId, drafts) => {
        appends++;
        if (appends === 1) {
          await chronicle.append(worldId, [
            {
              key: "past:learn:skill:attack:1",
              at: 1,
              body: { type: "past.knowledge_found", knowledgeId: "skill:attack:1" },
            },
          ]);
          return { ok: false, reason: "stale", detail: "another writer won" };
        }
        return chronicle.append(worldId, drafts);
      },
    };
    const result = await buySkill(racing, WORLD, "max_hp", 1);
    expect(result).toMatchObject({ ok: false, reason: "too_few_points" });
    expect(appends).toBe(1);
  });

  it("treats a key conflict as success when another tab bought the level", async () => {
    const chronicle = await chronicleWith([runDraft(1, 900, 0)]);
    let appends = 0;
    const racing: Chronicle = {
      load: (worldId) => chronicle.load(worldId),
      append: async (worldId, drafts) => {
        appends++;
        if (appends === 1) {
          // The other tab buys the same level at a different run
          // number first: same key, different `at`.
          await chronicle.append(worldId, [
            {
              key: "past:learn:skill:max_hp:1",
              at: 7,
              body: { type: "past.knowledge_found", knowledgeId: "skill:max_hp:1" },
            },
          ]);
        }
        return chronicle.append(worldId, drafts);
      },
    };
    const result = await buySkill(racing, WORLD, "max_hp", 2);
    expect(result).toMatchObject({ ok: true, skill: "max_hp", level: 1 });
    const loaded = await chronicle.load(WORLD);
    if (!loaded.ok) throw new Error(loaded.detail);
    // Spent once, not twice.
    expect(points(loaded.events)).toEqual({ earned: 30, spent: 2, balance: 28 });
  });
});
