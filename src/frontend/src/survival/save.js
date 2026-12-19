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
import { createWorldFiles } from "./survivalWorldFiles.js";
import { packTerrainChanges } from "./worldGridPersistence.js";

const worldIdLimit = 2 ** 32;

export function createSurvivalSave(deps) {
  const { $, mode, getState, setPhase, setMessage, clearGameplayInput } = deps;
  const SAVE_VERSION = 8;
  const generation = `g${CURRENT_SURVIVAL_GENERATION}`;
  const saveKey = scopedSaveKey(`emberwood-survival-1:${generation}`);
  const worldCatalogKey = scopedSaveKey(`emberwood-worlds:${generation}`);
  const worldChoiceKey = scopedSaveKey(`emberwood-world-choice:${generation}`);
  const worldSlot = (id) => (id === "classic" ? saveKey : `${saveKey}-${id}`);
  const releaseSlot = (id) =>
    id === "classic" ? "emberwood-survival-1" : `emberwood-survival-1-${id}`;
  const validWorldId = (id) =>
    id === "classic" ||
    (typeof id === "string" &&
      /^\d{1,10}$/.test(id) &&
      Number(id) < worldIdLimit);
  const worldBackups = new Map();
  const knownWorlds = new Set();
  let activeWorld = "classic";

  function collectWorlds(key) {
    const catalog = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(catalog)) {
      for (const id of catalog) {
        if (validWorldId(id)) knownWorlds.add(id);
      }
    }
  }

  if (!liveWorld)
    try {
      collectWorlds(worldCatalogKey);
      const previous = localStorage.getItem(worldChoiceKey);
      if (validWorldId(previous)) activeWorld = previous;
    } catch {
      activeWorld = "classic";
    }

  const { hydrateLoadedSave, ...codec } = createSaveCodec({
    ...deps,
    SAVE_VERSION,
  });

  if (!liveWorld && playtestSaveGeneration === null) {
    try {
      collectWorlds("emberwood-worlds");
      const previous = localStorage.getItem("emberwood-world-choice");
      if (!readSave() && validWorldId(previous) && readSave(previous))
        activeWorld = previous;
    } catch (error) {
      console.warn("Could not read the Survival release catalog.", error);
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
    if (sourceFrozen()) return false;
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
      worldBackups.set(activeWorld, serialized);
      localStorage.setItem(worldSlot(activeWorld), serialized);
      if (report) setMessage("Survival progress saved.");
      return true;
    } catch {
      if (report)
        setMessage(`The browser cannot write to the archive. ${saveRetryHelp}`);
      return false;
    }
  }

  function readRaw(id) {
    return (
      localStorage.getItem(worldSlot(id)) ??
      (playtestSaveGeneration === null
        ? localStorage.getItem(releaseSlot(id))
        : null)
    );
  }

  function replaceRaw(id, raw) {
    localStorage.setItem(worldSlot(id), raw);
    worldBackups.set(id, raw);
  }

  function readSave(id = activeWorld) {
    try {
      return hydrateLoadedSave(JSON.parse(worldBackups.get(id) ?? readRaw(id)));
    } catch {}
    return null;
  }

  function randomWorldId() {
    let id;
    do {
      id = String(crypto.getRandomValues(new Uint32Array(1))[0]);
    } while (knownWorlds.has(id));
    return id;
  }

  const seedFromText = (text) => parseSeedFromText(text, randomWorldId);
  const worldLabel = (id) =>
    id === "classic" ? "Old Woodland" : `Seeds ${id}`;

  function registerWorld() {
    knownWorlds.add(activeWorld);
    try {
      localStorage.setItem(worldCatalogKey, JSON.stringify([...knownWorlds]));
      localStorage.setItem(worldChoiceKey, activeWorld);
    } catch {}
  }

  function hasSavedWorld(id) {
    try {
      if (worldBackups.has(id) || localStorage.getItem(worldSlot(id)) !== null)
        return true;
      // An old catalog can still list a generation the loader rejects.
      return playtestSaveGeneration === null && readSave(id) !== null;
    } catch {
      return false;
    }
  }

  function openWorldPicker() {
    if (liveWorld) {
      location.assign("./?worlds");
      return;
    }
    const { phase, craftJob } = getState();
    if (mode !== "survival" || phase !== "play" || craftJob) return;
    setPhase("worlds");
    clearGameplayInput();
    const options = [];
    for (const id of new Set([...knownWorlds, "classic"])) {
      if (hasSavedWorld(id))
        options.push(`<option value="${id}">${worldLabel(id)}</option>`);
    }
    const savedWorlds = $("savedWorlds");
    savedWorlds.innerHTML = options.join("");
    savedWorlds.value = activeWorld;
    $("seedInput").value = "";
    $("survivalPreset").value = "standard";
    $("worldDialog").showModal();
  }

  return {
    SAVE_VERSION,
    validWorldId,
    getActiveWorld: () => activeWorld,
    setActiveWorld: (id) => {
      activeWorld = id;
    },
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
      readRaw,
      replaceRaw,
      hydrateLoadedSave,
      writeSave,
      () => activeWorld,
    ),
  };
}
