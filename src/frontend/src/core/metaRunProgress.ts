import { META_UNLOCK_DEFS, matchesCondition } from "@/shared/metaUnlocks.js";
import {
  contractRewardBonus,
  isConsumableCraft,
  settleContractEvents,
} from "@/systems/combat/difficultyContracts";
import { EVT } from "./events";
import { loadGameData } from "./gameData";
import {
  type MetaRunCounts,
  type MetaState,
  readMetaCount,
  readMetaIds,
  unlockEligibleHeroes,
} from "./metaDocument";
import { isRecord } from "./saveMigration";
import type { GameEvent, RunState } from "./types";

interface MetaRunProgress extends MetaRunCounts {
  bosses: string[];
  notes: string[];
  unlocks: string[];
}

export interface MetaRunUpdate {
  runId: string;
  progress: MetaRunProgress;
  bonus?: MetaRunCounts;
}

const checkpoints = new WeakMap<Readonly<RunState>, MetaRunProgress>();
const zero = { kills: 0, consumables: 0 };
const empty = { ...zero, bosses: [], notes: [], unlocks: [] };

export function metaRunCheckpoint(run: Readonly<RunState>) {
  return checkpoints.get(run);
}

export function restoreMetaRunCheckpoint(run: RunState, value: unknown) {
  if (!isRecord(value)) return;
  checkpoints.set(run, {
    kills: readMetaCount(value.kills),
    consumables: readMetaCount(value.consumables),
    bosses: readMetaIds(value.bosses),
    notes: readMetaIds(value.notes),
    unlocks: readMetaIds(value.unlocks),
  });
}

/** Imports carry a cursor only for progress already credited on this device. */
export function capImportedMetaProgress(run: RunState, meta: MetaState) {
  const imported = checkpoints.get(run);
  const credited = Object.hasOwn(meta.runCredits, run.runId)
    ? meta.runCredits[run.runId]
    : undefined;
  if (!imported || !credited) {
    checkpoints.delete(run);
    return;
  }
  checkpoints.set(run, {
    ...empty,
    kills: Math.min(credited.kills, imported.kills),
    consumables: Math.min(credited.consumables, imported.consumables),
  });
}

const triggers: Record<string, (events: readonly GameEvent[]) => boolean> = {
  first_seal_collected: (events) =>
    events.some((e) => e.type === EVT.sealCollected),
  ember_dust_collected: (events) =>
    events.some(
      (e) => e.type === EVT.itemPicked && e.payload.itemId === "ember_dust",
    ),
  run_won: (events) =>
    events.some((e) => e.type === EVT.runEnded && e.payload.status === "won"),
};

function appendUnique(target: string[], values: readonly string[]) {
  const added = values.filter((id) => !target.includes(id));
  target.push(...added);
  return added;
}

/** Forward cumulative per-run counts and earned IDs, with the contract bonus only at the end. */
export function collectMetaRunUpdate(
  run: Readonly<RunState>,
  events: readonly GameEvent[],
): MetaRunUpdate | undefined {
  if (!events.length) return;
  const data = loadGameData();
  const previous = checkpoints.get(run) ?? empty;
  const progress = {
    ...previous,
    bosses: [...previous.bosses],
    notes: [...previous.notes],
    unlocks: [...previous.unlocks],
  };
  let changed = false;
  let ended = false;
  for (const event of events) {
    if (event.type === EVT.runEnded) ended = true;
    else if (event.type === EVT.enemyDefeated) {
      progress.kills++;
      const id = event.payload.enemyId;
      if (
        typeof id === "string" &&
        (id === "beacon_keeper" ||
          data.enemies.get(id)?.seedType === "warden_phase")
      )
        appendUnique(progress.bosses, [id]);
      changed = true;
    } else if (isConsumableCraft(event, data)) {
      progress.consumables++;
      changed = true;
    }
  }
  changed =
    appendUnique(
      progress.notes,
      data.balance.meta.notes
        .filter(({ trigger }) => triggers[trigger]?.(events))
        .map(({ id }) => id),
    ).length > 0 || changed;
  changed =
    appendUnique(
      progress.unlocks,
      META_UNLOCK_DEFS.filter(
        ({ sourceMode, condition }) =>
          sourceMode === "adventure" && matchesCondition(condition, events),
      ).map(({ id }) => id),
    ).length > 0 || changed;
  if (!changed && !ended) return;
  checkpoints.set(run, progress);
  return {
    runId: run.runId,
    progress,
    ...(ended && { bonus: contractRewardBonus(run) }),
  };
}

export function applyMetaRunUpdate(meta: MetaState, update?: MetaRunUpdate) {
  const result = {
    unlockedNotes: [] as string[],
    unlockedHeroes: [] as string[],
    unlockedCrossMode: [] as string[],
    changed: false,
  };
  if (!update || meta.settledRunIds.includes(update.runId)) return result;
  const { runId, progress, bonus } = update;
  const prior = Object.hasOwn(meta.runCredits, runId)
    ? meta.runCredits[runId]
    : zero;
  const kills = Math.max(0, progress.kills - prior.kills);
  const consumables = Math.max(0, progress.consumables - prior.consumables);
  meta.progress.totalKills += kills + (bonus?.kills ?? 0);
  meta.progress.totalConsumablesCrafted +=
    consumables + (bonus?.consumables ?? 0);
  if (bonus) {
    meta.settledRunIds.push(runId);
    Reflect.deleteProperty(meta.runCredits, runId);
  } else if (kills || consumables) {
    meta.runCredits = {
      ...meta.runCredits,
      [runId]: {
        kills: prior.kills + kills,
        consumables: prior.consumables + consumables,
      },
    };
  }
  const bosses = appendUnique(meta.progress.defeatedBossIds, progress.bosses);
  result.unlockedNotes = appendUnique(meta.notes, progress.notes);
  result.unlockedCrossMode = appendUnique(meta.unlocks, progress.unlocks);
  result.unlockedHeroes = unlockEligibleHeroes(meta);
  result.changed = Boolean(
    bonus ||
      kills ||
      consumables ||
      bosses.length ||
      result.unlockedNotes.length ||
      result.unlockedHeroes.length ||
      result.unlockedCrossMode.length,
  );
  return result;
}

export function applyRunEventsToMeta(
  meta: MetaState,
  run: RunState,
  events: readonly GameEvent[],
) {
  if (meta.settledRunIds.includes(run.runId)) return applyMetaRunUpdate(meta);
  if (!checkpoints.has(run) && Object.hasOwn(meta.runCredits, run.runId))
    checkpoints.set(run, { ...empty, ...meta.runCredits[run.runId] });
  settleContractEvents(run, events, loadGameData());
  return applyMetaRunUpdate(meta, collectMetaRunUpdate(run, events));
}
