import { scopedSaveKey } from "../core/playtestSaveScope.ts";
import { critterGroundForSave } from "../systems/survival/campCritterWork.ts";
import { serializePlants } from "../systems/survival/plantSystem.ts";
import { seedFromText as parseSeedFromText } from "../systems/survival/survivalNoise.ts";
import { serializeWeather } from "../systems/survival/weatherSystem.ts";
import { createSaveCodec } from "./saveCodec.js";

const worldIdLimit = 2 ** 32;

export function createSurvivalSave(deps) {
  const { $, mode, getState, setPhase, setMessage, clearGameplayInput } = deps;
  const SAVE_VERSION = 8;
  const saveKey = scopedSaveKey("emberwood-survival-1");
  const worldCatalogKey = scopedSaveKey("emberwood-worlds");
  const worldChoiceKey = scopedSaveKey("emberwood-world-choice");
  const worldSlot = (id) => (id === "classic" ? saveKey : `${saveKey}-${id}`);
  const validWorldId = (id) =>
    id === "classic" ||
    (typeof id === "string" &&
      /^\d{1,10}$/.test(id) &&
      Number(id) < worldIdLimit);
  const worldBackups = new Map();
  const knownWorlds = new Set();
  let activeWorld = "classic";

  try {
    const catalog = JSON.parse(localStorage.getItem(worldCatalogKey) || "[]");
    if (Array.isArray(catalog)) {
      for (const id of catalog) {
        if (validWorldId(id)) knownWorlds.add(id);
      }
    }
    const previous = localStorage.getItem(worldChoiceKey);
    if (validWorldId(previous)) activeWorld = previous;
  } catch {}

  const { hydrateLoadedSave, ...codec } = createSaveCodec({
    ...deps,
    SAVE_VERSION,
  });

  function writeSave(report = false) {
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
    if (mode !== "survival" || !survival) return false;
    try {
      const { x, y, hp, dx, dy } = player;
      survival.iceFishingRng = fishing.rngState;
      survival.elements = elementGrid.toJSON();
      survival.weather = serializeWeather(weatherState);
      survival.plants = serializePlants(plantRegistry);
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
      const savedSurvival = codec.convertSurvivalSave(
        {
          ...survival,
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
      const serialized = JSON.stringify({
        version: SAVE_VERSION,
        survival: savedSurvival,
        hero: { x, y, hp, dx, dy },
      });
      worldBackups.set(activeWorld, serialized);
      localStorage.setItem(worldSlot(activeWorld), serialized);
      if (report) setMessage("Survival progress saved.");
      return true;
    } catch {
      if (report) {
        setMessage(
          "The browser cannot write to the archive. You can continue during this opening.",
        );
      }
      return false;
    }
  }

  function readSave(id = activeWorld) {
    try {
      const raw =
        worldBackups.get(id) || localStorage.getItem(worldSlot(id)) || "null";
      return hydrateLoadedSave(JSON.parse(raw));
    } catch {}
    return null;
  }

  function randomWorldId() {
    let id;
    do {
      id = String(Math.floor(Math.random() * worldIdLimit));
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

  function openWorldPicker() {
    const { phase, craftJob } = getState();
    if (mode !== "survival" || phase !== "play" || craftJob) return;
    setPhase("worlds");
    clearGameplayInput();
    const options = [];
    for (const id of new Set([...knownWorlds, "classic"])) {
      if (readSave(id))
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
    readSave,
    registerWorld,
    openWorldPicker,
  };
}
