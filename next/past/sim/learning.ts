import type {
  Chronicle,
  ChronicleDraft,
  ChronicleEvent,
} from "../../shared/contracts";
import learning from "../data/learning.json";
import type { Bonus } from "./combat/types";

/**
 * Between-runs learning (card 1.5). Nothing stores a balance: points
 * and owned skills are computed from chronicle events every time.
 * Costs and effects live in past/data/learning.json; an effect is the
 * cumulative sim bonus at that level.
 */
export const SKILLS = ["max_hp", "attack", "area", "speed", "resistance"] as const;
export type SkillId = (typeof SKILLS)[number];

interface SkillDef {
  bonus: "maxHp" | "attack" | "area" | "speed" | "resistance";
  levels: { cost: number; effect: number }[];
}

// JSON imports widen string unions to string; learning.test.ts checks the shape.
const DEFS = learning as unknown as Record<SkillId, SkillDef>;

export function skillLevels(skill: SkillId): readonly { cost: number; effect: number }[] {
  return DEFS[skill].levels;
}

/** Levels of `skill` the events say are owned, as a set of level numbers. */
export function ownedLevels(
  events: readonly ChronicleEvent[],
  skill: SkillId,
): ReadonlySet<number> {
  const owned = new Set<number>();
  const prefix = `skill:${skill}:`;
  for (const { body } of events) {
    if (body.type !== "past.knowledge_found") continue;
    if (!body.knowledgeId.startsWith(prefix)) continue;
    const level = Number(body.knowledgeId.slice(prefix.length));
    if (Number.isInteger(level) && level >= 1 && level <= DEFS[skill].levels.length) {
      owned.add(level);
    }
  }
  return owned;
}

/** The next level that may be bought, or null when every level is owned. */
export function nextLevel(events: readonly ChronicleEvent[], skill: SkillId): number | null {
  const owned = ownedLevels(events, skill);
  for (let level = 1; level <= DEFS[skill].levels.length; level++) {
    if (!owned.has(level)) return level;
  }
  return null;
}

export interface Points {
  earned: number;
  spent: number;
  balance: number;
}

/** Points from the events alone: earned by runs, spent on owned skills. */
export function points(events: readonly ChronicleEvent[]): Points {
  let earned = 0;
  for (const { body } of events) {
    if (body.type === "past.run_ended") {
      earned += Math.floor(body.seconds / 30) + Math.floor(body.felled / 100);
    }
  }
  let spent = 0;
  for (const skill of SKILLS) {
    for (const level of ownedLevels(events, skill)) {
      spent += DEFS[skill].levels[level - 1].cost;
    }
  }
  return { earned, spent, balance: earned - spent };
}

/** The sim bonus the owned skills add up to. */
export function learningBonus(events: readonly ChronicleEvent[]): Bonus {
  const bonus: Record<string, number> = {};
  for (const skill of SKILLS) {
    const owned = ownedLevels(events, skill);
    if (owned.size === 0) continue;
    const highest = Math.max(...owned);
    bonus[DEFS[skill].bonus] = DEFS[skill].levels[highest - 1].effect;
  }
  return bonus;
}

export type BuyResult =
  | { ok: true; skill: SkillId; level: number; events: readonly ChronicleEvent[] }
  | {
      ok: false;
      reason: "too_few_points" | "complete" | "unreadable" | "append_failed";
      detail: string;
    };

/**
 * Buy the next level of a skill. Loads fresh and checks the balance
 * just before appending; after a `stale` result it loads and checks
 * again. Nothing is appended when the balance is too low.
 */
export async function buySkill(
  chronicle: Chronicle,
  worldId: string,
  skill: SkillId,
  runNumber: number,
): Promise<BuyResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const loaded = await chronicle.load(worldId);
    if (!loaded.ok) {
      return { ok: false, reason: "unreadable", detail: loaded.detail };
    }
    const level = nextLevel(loaded.events, skill);
    if (level === null) {
      return { ok: false, reason: "complete", detail: `${skill} has no level left to learn` };
    }
    const cost = DEFS[skill].levels[level - 1].cost;
    const balance = points(loaded.events).balance;
    if (balance < cost) {
      return {
        ok: false,
        reason: "too_few_points",
        detail: `level ${level} costs ${cost} points, balance is ${balance}`,
      };
    }
    const knowledgeId = `skill:${skill}:${level}`;
    const draft: ChronicleDraft = {
      key: `past:learn:${knowledgeId}`,
      at: runNumber,
      body: { type: "past.knowledge_found", knowledgeId },
    };
    const appended = await chronicle.append(worldId, [draft]);
    if (appended.ok) {
      const after = await chronicle.load(worldId);
      return {
        ok: true,
        skill,
        level,
        events: after.ok ? after.events : [...loaded.events],
      };
    }
    if (appended.reason === "key_conflict") {
      // Another tab bought this level first (same key, different run
      // number). If the level is owned now, that is success, not a
      // failed save.
      const after = await chronicle.load(worldId);
      if (after.ok && ownedLevels(after.events, skill).has(level)) {
        return { ok: true, skill, level, events: after.events };
      }
      return { ok: false, reason: "append_failed", detail: appended.detail };
    }
    if (appended.reason !== "stale") {
      return { ok: false, reason: "append_failed", detail: appended.detail };
    }
    // Another writer won: load and check the balance again.
  }
  return { ok: false, reason: "append_failed", detail: "another writer kept winning" };
}
