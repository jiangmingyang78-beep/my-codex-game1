import {
  CAMP_NOTE_TEXT,
  type GameData,
  type HeroUnlock,
  getBrowserStorage,
  getSystems,
  isHeroUnlocked,
  loadGameData,
  loadMeta,
  loadRun,
} from "@/core";
import { clockLabel, phaseLabel } from "@/core/clock";
import {
  META_UNLOCK_DEFS,
  readCrossModeUnlocks,
} from "@/shared/metaUnlocks.js";
import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/dawn";
import { recoverRunSave } from "../session/runSaveLock";
import { uiStore } from "./store";

/** Keeps saved run details and records current across tabs. */
export function watchTitleSave(ready: () => void): () => void {
  refreshTitleInfo();
  const storage = getBrowserStorage();
  let active = true;
  void recoverRunSave(storage)
    .catch(() => {})
    .then(() => {
      if (!active) return;
      refreshTitleInfo();
      ready();
    });
  const { runKey, runBackupKey, metaKey } = loadGameData().balance.storage;
  const readable = storage ?? getBrowserStorage({ requireWritable: false });
  const onStorage = (event: StorageEvent) => {
    if (
      event.storageArea === readable &&
      (event.key === null ||
        event.key === runKey ||
        event.key === runBackupKey ||
        event.key === metaKey)
    )
      refreshTitleInfo();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    active = false;
    window.removeEventListener("storage", onStorage);
  };
}

/** Reads the save and camp notes once so the menu can enable Continue (works without Phaser). */
export function refreshTitleInfo(): void {
  try {
    const storage = getBrowserStorage();
    const sys = getSystems();
    const { data } = sys;
    const load = loadRun(storage, sys);
    const snapshot = load.snapshot;
    const readable = storage ?? getBrowserStorage({ requireWritable: false });
    const meta = loadMeta(readable);
    const notes = meta.notes.map((id) => ({
      id,
      ...(CAMP_NOTE_TEXT[id] ?? { title: id, body: "" }),
    }));
    const unlocked = readCrossModeUnlocks(readable);
    let crossModeUnlockCount = 0;
    let crossModeUnlockTotal = 0;
    for (const rule of META_UNLOCK_DEFS) {
      if (rule.targetMode !== "survival") continue;
      crossModeUnlockTotal++;
      if (unlocked.has(rule.id)) crossModeUnlockCount++;
    }
    uiStore.set({
      title: {
        crossModeUnlockCount,
        crossModeUnlockTotal,
        hasSave: snapshot !== null,
        savedAt: load.savedAt,
        checkpoint: snapshot
          ? {
              when: `${phaseLabel(snapshot.day, snapshot.phase)} · ${clockLabel(snapshot.elapsedSec, data.balance)}`,
              region:
                data.regions.get(snapshot.regionId)?.name ?? snapshot.regionId,
              hero: data.heroes.get(snapshot.heroId)?.name ?? snapshot.heroId,
              campLevel: snapshot.campLevel,
              seals: `${countBeaconSeals(snapshot)}/${BEACON_SEAL_IDS.length}`,
            }
          : null,
        eternalBestSec: meta.eternalBestSec,
        eternalBestKills: meta.eternalBestKills,
        notice: load.notice,
        notes,
        worldTagline: data.lore.worldTagline,
        heroes: Array.from(data.heroes.values(), (definition) => ({
          definition,
          unlocked: isHeroUnlocked(meta, definition.id),
          unlockText: unlockDescription(data, definition.unlock),
        })),
        selectedHeroId:
          uiStore.get().title.selectedHeroId || data.defaultHeroId,
      },
    });
  } catch (error) {
    console.error(error);
  }
}

function unlockDescription(data: GameData, unlock: HeroUnlock): string {
  switch (unlock.type) {
    case "default":
      return "Available by default";
    case "boss_defeated":
      return `Defeat ${data.enemies.get(unlock.enemyId)?.name ?? unlock.enemyId}`;
    case "consumables_crafted":
      return `Craft food, medicine, or consumables ${unlock.count} times`;
    case "kills":
      return `Defeat ${unlock.count} enemies`;
    case "camp_notes":
      return `Collect ${unlock.count} camp notes`;
  }
}

export function selectTitleHero(heroId: string): void {
  const { screen, title } = uiStore.get();
  if (
    screen !== "title" ||
    !title.heroes.some(({ definition }) => definition.id === heroId)
  )
    return;
  uiStore.set({ title: { ...title, selectedHeroId: heroId } });
}
