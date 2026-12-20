import { liveWorld } from "../adapters/liveWorld";
import { sourceFrozen } from "../adapters/storage/freeze";
import { worldText } from "../adapters/worldText";
import { serializeWorld } from "../core/rleSaveCodec.ts";
import {
  encounterProgressForSave,
  playtestSaveGeneration,
  scopedSaveKey,
} from "../core/saveMigration.ts";
import { critterGroundForSave } from "../systems/survival/campCritterWork.ts";
import { serializePlants } from "../systems/survival/plantSystem.ts";
import { CURRENT_SURVIVAL_GENERATION } from "../systems/survival/survivalBiomes.ts";
import { seedFromText as parseSeedFromText } from "../systems/survival/survivalNoise.ts";
import { serializeWeather } from "../systems/survival/weatherSystem.ts";
import { createSaveCodec } from "./saveCodec.js";
import { saveRetryHelp } from "./saveWarning.js";
import {
  createSurvivalCheckpoints,
  worldReadMessage,
} from "./survivalCheckpoints.js";
import { createWorldFiles } from "./survivalWorldFiles.js";
import { packTerrainChanges } from "./worldGridPersistence.js";

const worldIdLimit = 2 ** 32;

export function createSurvivalSave(deps) {
  const { $, mode, getState, setPhase, setMessage, clearGameplayInput } = deps;
  const SAVE_VERSION = 8;
  const generation = `g${CURRENT_SURVIVAL_GENERATION}`;
  const worldCatalogKey = scopedSaveKey(`emberwood-worlds:${generation}`);
  const worldChoiceKey = scopedSaveKey(`emberwood-world-choice:${generation}`);
  const validWorldId = (id) =>
    id === "classic" ||
    (typeof id === "string" &&
      /^\d{1,10}$/.test(id) &&
      Number(id) < worldIdLimit);
  const knownWorlds = new Set();
  let activeWorld = "classic";
  let activeCheckpoint;
  let registered = false;

  function collectWorlds(key) {
    const catalog = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(catalog)) throw new Error("Invalid world catalog");
    for (const id of catalog) {
      if (validWorldId(id)) knownWorlds.add(id);
    }
  }

  const { hydrateLoadedSave, ...codec } = createSaveCodec({
    ...deps,
    SAVE_VERSION,
  });
  const { readCheckpoint, readSave, writeCheckpoint } =
    createSurvivalCheckpoints(
      CURRENT_SURVIVAL_GENERATION,
      SAVE_VERSION,
      hydrateLoadedSave,
    );

  function initialWorld() {
    let id = "classic";
    try {
      const choice = localStorage.getItem(worldChoiceKey);
      if (validWorldId(choice)) id = choice;
      const selected = readSave(id);
      if (
        choice !== null ||
        selected.status !== "missing" ||
        playtestSaveGeneration !== null
      )
        return selected;
      const legacy = localStorage.getItem("emberwood-world-choice");
      if (validWorldId(legacy)) {
        const previous = readSave(legacy);
        if (previous.status !== "missing" && previous.status !== "retired")
          return previous;
      }
      return selected;
    } catch {
      return { id, status: "unreadable" };
    }
  }

  if (!liveWorld) {
    const catalogs = [worldCatalogKey];
    if (playtestSaveGeneration === null) catalogs.push("emberwood-worlds");
    for (const key of catalogs) {
      try {
        collectWorlds(key);
      } catch (error) {
        console.warn("Could not read the Survival world catalog.", error);
      }
    }
  }

  function serializeSave() {
    const {
      survival,
      player,
      enemies,
      fishing,
      elementGrid,
      weatherState,
      plantRegistry,
      survivalViews,
      critterWork,
    } = getState();
    if (mode !== "survival" || !survival) throw new Error("No active camp");
    const { x, y, hp, dx, dy } = player;
    const encounterEntries = [];
    const raiders = [];
    for (const e of enemies) {
      if (!(e.hp > 0)) continue;
      if (e.encounterEnemyKey) {
        encounterEntries.push([
          e.encounterEnemyKey,
          { x: e.x, y: e.y, hp: e.hp },
        ]);
      }
      if (e.raid) {
        raiders.push({
          id: e.enemyId,
          x: e.x,
          y: e.y,
          hp: e.hp,
          stakeAt: e.stakeAt,
          raidApproachReached: e.raidApproachReached,
        });
      }
    }
    const { elements: _legacyElements, removed, ...dynamic } = survival;
    const savedSurvival = codec.convertSurvivalSave(
      {
        ...dynamic,
        iceFishingRng: fishing.rngState,
        weather: serializeWeather(weatherState),
        plants: serializePlants(plantRegistry),
        encounterProgress: encounterProgressForSave(survival.encounterProgress),
        stock: survivalViews.stockForSave(survival.stock),
        groundItems: critterGroundForSave(
          critterWork,
          survival.groundItems,
          survival.age,
        ),
        critterWorkClock:
          critterWork.nextAt === undefined
            ? undefined
            : { nextAt: critterWork.nextAt, round: critterWork.round },
        encounterEnemies: Object.fromEntries(encounterEntries),
        raiders,
      },
      true,
    );
    return JSON.stringify(
      serializeWorld(
        {
          version: SAVE_VERSION,
          survival: savedSurvival,
          hero: { x, y, hp, dx, dy, chemistryStatus: player.chemistryStatus },
        },
        {
          ...elementGrid.saveLayers(),
          terrain: packTerrainChanges(removed, deps.terrainTile),
        },
      ),
    );
  }
  function writeSave(report = false) {
    if (sourceFrozen() || (!liveWorld && !activeCheckpoint)) return false;
    try {
      const serialized = serializeSave();
      if (liveWorld) {
        if (liveWorld.frozen) return false;
        if (report) setMessage(worldText.saving);
        void liveWorld.save(serialized).then((ok) => {
          if (report) setMessage(ok ? worldText.saved : worldText.error);
        });
        return true;
      }
      activeCheckpoint = writeCheckpoint(
        activeWorld,
        activeCheckpoint,
        serialized,
      );
      if (!registered) registerWorld();
      if (report) setMessage("Survival progress saved.");
      return true;
    } catch {
      if (report)
        setMessage(`The browser cannot write to the archive. ${saveRetryHelp}`);
      return false;
    }
  }

  function randomWorldId() {
    for (let attempt = 0; attempt < 32; attempt++) {
      const id = String(crypto.getRandomValues(new Uint32Array(1))[0]);
      if (!liveWorld && knownWorlds.has(id)) continue;
      if (liveWorld || readCheckpoint(id).raw === null) return id;
    }
    throw new Error("Could not select an unused world seed.");
  }

  const seedFromText = (text) => parseSeedFromText(text, randomWorldId);
  const worldLabel = (id) =>
    id === "classic" ? "Old Woodland" : `Seeds ${id}`;

  function registerWorld() {
    knownWorlds.add(activeWorld);
    try {
      collectWorlds(worldCatalogKey);
      localStorage.setItem(worldCatalogKey, JSON.stringify([...knownWorlds]));
      localStorage.setItem(worldChoiceKey, activeWorld);
      registered = true;
    } catch {
      // The checkpoint is safe. Retry catalog registration with the next save.
      registered = false;
    }
  }

  function openWorldPicker(blocked) {
    if (liveWorld) {
      location.assign("./?worlds");
      return;
    }
    const { phase, craftJob } = getState();
    if (!blocked && (mode !== "survival" || phase !== "play" || craftJob))
      return;
    setPhase("worlds");
    clearGameplayInput();
    const ids = new Set([...knownWorlds, "classic"]);
    if (blocked) ids.add(blocked.id);
    const savedWorlds = $("savedWorlds");
    savedWorlds.replaceChildren();
    for (const id of ids) {
      const status = readSave(id).status;
      if (id === blocked?.id || (status !== "missing" && status !== "retired"))
        savedWorlds.add(new Option(worldLabel(id), id));
    }
    savedWorlds.value = blocked?.id ?? activeWorld;
    $("seedInput").value = "";
    $("survivalPreset").value = "standard";
    $("closeWorld").textContent = blocked ? "Main menu" : "Return to game";
    $("worldDialog").showModal();
    if (blocked) {
      const status = $("worldFileStatus");
      status.textContent = worldReadMessage(blocked.status);
      status.tabIndex = -1;
      status.focus();
    }
  }

  return {
    SAVE_VERSION,
    validWorldId,
    getActiveWorld: () => activeWorld,
    activateWorld: ({ id, checkpoint }) => {
      activeWorld = id;
      activeCheckpoint = checkpoint;
      registered = false;
    },
    initialWorld,
    worldLabel,
    randomWorldId,
    seedFromText,
    ...codec,
    writeSave,
    serializeSave,
    hydrateLoadedSave,
    readSave,
    registerWorld,
    openWorldPicker,
    files: createWorldFiles(
      readCheckpoint,
      readSave,
      writeCheckpoint,
      hydrateLoadedSave,
      writeSave,
      () => (activeCheckpoint ? activeWorld : null),
    ),
  };
}
