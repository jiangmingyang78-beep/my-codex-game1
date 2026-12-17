import {
  META_SCHEMA_VERSION,
  crossModeUnlocksFromMeta,
  parseMetaDocument,
  supportsMetaDocument,
} from "@/shared/metaUnlocks.js";
import type { HeroUnlock } from "./dataTypes";
import { loadGameData } from "./gameData";
import { isRecord } from "./saveMigration";

export interface MetaRunCounts {
  kills: number;
  consumables: number;
}

export interface MetaState {
  schemaVersion: number;
  notes: string[];
  settledRunIds: string[];
  runCredits: Record<string, MetaRunCounts>;
  unlockedHeroes: string[];
  unlocks: string[];
  progress: {
    totalKills: number;
    totalConsumablesCrafted: number;
    defeatedBossIds: string[];
  };
  /** Eternal Mode best results (optional, absent in older documents). */
  eternalBestSec?: number;
  eternalBestKills?: number;
}

export function emptyMeta(): MetaState {
  return {
    schemaVersion: META_SCHEMA_VERSION,
    notes: [],
    settledRunIds: [],
    runCredits: {},
    unlockedHeroes: [loadGameData().defaultHeroId],
    unlocks: [],
    progress: {
      totalKills: 0,
      totalConsumablesCrafted: 0,
      defeatedBossIds: [],
    },
  };
}

export function readMetaIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(value.filter((id): id is string => typeof id === "string")),
  ];
}

export function readMetaCount(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0;
}

export function normalizeMeta(
  value: Record<string, unknown> | null,
): MetaState {
  const data = loadGameData();
  const meta = emptyMeta();
  if (!value || !supportsMetaDocument(value)) return meta;
  meta.unlocks = readMetaIds([
    ...readMetaIds(value.unlocks),
    ...crossModeUnlocksFromMeta(value),
  ]);
  meta.notes = readMetaIds(value.notes).filter((id) =>
    Object.hasOwn(data.lore.campNotes, id),
  );
  meta.settledRunIds = readMetaIds(value.settledRunIds);
  if (isRecord(value.runCredits)) {
    meta.runCredits = Object.fromEntries(
      Object.entries(value.runCredits).flatMap(([id, credit]) =>
        isRecord(credit)
          ? [
              [
                id,
                {
                  kills: readMetaCount(credit.kills),
                  consumables: readMetaCount(credit.consumables),
                },
              ],
            ]
          : [],
      ),
    );
  }
  for (const id of readMetaIds(value.unlockedHeroes)) {
    if (data.heroes.has(id) && !meta.unlockedHeroes.includes(id))
      meta.unlockedHeroes.push(id);
  }
  if (isRecord(value.progress)) {
    meta.progress = {
      totalKills: readMetaCount(value.progress.totalKills),
      totalConsumablesCrafted: readMetaCount(
        value.progress.totalConsumablesCrafted,
      ),
      defeatedBossIds: readMetaIds(value.progress.defeatedBossIds).filter(
        (id) => data.enemies.has(id),
      ),
    };
  }
  unlockEligibleHeroes(meta);
  if (typeof value.eternalBestSec === "number")
    meta.eternalBestSec = readMetaCount(value.eternalBestSec);
  if (typeof value.eternalBestKills === "number")
    meta.eternalBestKills = readMetaCount(value.eternalBestKills);
  return meta;
}

function validCounts(value: Record<string, unknown>, keys: readonly string[]) {
  return keys.every(
    (key) =>
      value[key] === undefined || readMetaCount(value[key]) === value[key],
  );
}

function validIds(value: Record<string, unknown>, keys: readonly string[]) {
  return keys.every((key) => {
    const ids = value[key];
    return (
      ids === undefined ||
      (Array.isArray(ids) && ids.every((id) => typeof id === "string"))
    );
  });
}

export function editableMetaDocument(raw: string | null) {
  if (raw === null) return null;
  const document = parseMetaDocument(raw);
  if (!document || !supportsMetaDocument(document))
    throw new Error("Incompatible or damaged device progress");
  const { progress, runCredits } = document;
  if (
    !validIds(document, [
      "notes",
      "unlocks",
      "unlockedHeroes",
      "settledRunIds",
    ]) ||
    !validCounts(document, ["eternalBestSec", "eternalBestKills"]) ||
    (progress !== undefined &&
      (!isRecord(progress) ||
        !validIds(progress, ["defeatedBossIds"]) ||
        !validCounts(progress, ["totalKills", "totalConsumablesCrafted"]))) ||
    (runCredits !== undefined &&
      (!isRecord(runCredits) ||
        !Object.values(runCredits).every(
          (entry) =>
            isRecord(entry) && validCounts(entry, ["kills", "consumables"]),
        )))
  )
    throw new Error("Damaged device progress");
  return document;
}

export function encodeMeta(
  document: Record<string, unknown> | null,
  meta: MetaState,
) {
  const previous = isRecord(document?.progress) ? document.progress : {};
  return JSON.stringify({
    ...document,
    ...meta,
    notes: readMetaIds([...readMetaIds(document?.notes), ...meta.notes]),
    unlockedHeroes: readMetaIds([
      ...readMetaIds(document?.unlockedHeroes),
      ...meta.unlockedHeroes,
    ]),
    progress: {
      ...previous,
      ...meta.progress,
      defeatedBossIds: readMetaIds([
        ...readMetaIds(previous.defeatedBossIds),
        ...meta.progress.defeatedBossIds,
      ]),
    },
  });
}

export function isHeroUnlocked(meta: MetaState, heroId: string): boolean {
  return (
    loadGameData().heroes.has(heroId) && meta.unlockedHeroes.includes(heroId)
  );
}

function meetsUnlock(meta: MetaState, unlock: HeroUnlock): boolean {
  switch (unlock.type) {
    case "default":
      return true;
    case "boss_defeated":
      return meta.progress.defeatedBossIds.includes(unlock.enemyId);
    case "consumables_crafted":
      return meta.progress.totalConsumablesCrafted >= unlock.count;
    case "kills":
      return meta.progress.totalKills >= unlock.count;
    case "camp_notes":
      return meta.notes.length >= unlock.count;
  }
}

export function unlockEligibleHeroes(meta: MetaState): string[] {
  const unlocked: string[] = [];
  for (const hero of loadGameData().heroes.values()) {
    if (isHeroUnlocked(meta, hero.id) || !meetsUnlock(meta, hero.unlock))
      continue;
    meta.unlockedHeroes.push(hero.id);
    unlocked.push(hero.id);
  }
  return unlocked;
}
