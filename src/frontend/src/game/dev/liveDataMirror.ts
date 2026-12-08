import type { GameData } from "@/core/dataTypes";
import { simFeatures } from "@/core/features/featureRegistry";
import { dataFiles, loadGameData } from "@/core/gameData";
import { isRecord } from "@/core/saveMigration";
import { validateDataSnapshot } from "@/core/schema/dataSnapshot";
import { invalid } from "@/core/schemaChecks";
import { getSystems } from "@/core/systems";
import type combatFeelJson from "@/data/combatFeelPresets.json";
import { refreshMythEquipment } from "@/systems/myth/mythEquipment";
import { refreshSurvivalLoot } from "@/systems/survival/frontierEcology";
import { refreshFarmGrowth } from "@/systems/survival/plantSystem";
import { generateWorld } from "@/systems/world/worldGen";
import {
  type WorldOverrides,
  syncResidentSpawns,
} from "@/systems/world/worldOverrides";
import { refreshFarmClock } from "../../survival/farmPlotClock";
import { COMBAT_FEEL_PRESETS } from "../feedback/combatFeelPresets";
import type { RunSession } from "../session/RunSession";
import {
  getReloadStatus,
  reportReload,
  subscribeReloadStatus,
} from "./hmrStatus";
import { mergeJson } from "./mergeJson";

export interface DataUpdate {
  path: string;
  raw?: string | null;
  error?: string;
  timestamp: number;
  heroSheets: Record<string, { width: number; height: number }>;
}

const files = import.meta.glob("../../data/*.json", {
  eager: true,
  import: "default",
});
const tables = new Map(
  Object.entries(files).map(([path, value]) => [
    path.slice("../../data/".length),
    value,
  ]),
);
const accepted = new Map(
  Array.from(tables, ([file, value]) => [file, structuredClone(value)]),
);
const revisions = new Map<string, number>();
const worldTables = new Set([
  "regions.json",
  "tiles.json",
  "encounters.json",
  "worldOverrides.json",
]);

function runtimeTables(candidate: ReadonlyMap<string, unknown>) {
  return Object.fromEntries(
    Object.keys(dataFiles).map((id) => [id, candidate.get(`${id}.json`)]),
  ) as typeof dataFiles;
}

function checkActive(
  previous: typeof dataFiles.balance,
  next: GameData,
  session?: RunSession,
) {
  for (const key of ["runKey", "runBackupKey", "metaKey"] as const) {
    if (previous.storage[key] !== next.balance.storage[key])
      invalid(
        `balance.json.storage.${key}`,
        "save key changes require a page reload",
      );
  }
  if (!session) return;
  if (previous.world.tileSizePx !== next.tileSize)
    invalid(
      "balance.json.world.tileSizePx",
      "tile size is fixed for the current run",
    );
  for (const [table, index, ids] of [
    ["heroes", next.heroes, [session.state.heroId]],
    ["regions", next.regions, session.eternal ? [] : [session.state.regionId]],
    [
      "enemies",
      next.enemies,
      Object.values(session.state.enemiesById).map((e) => e.enemyId),
    ],
  ] as const) {
    for (const id of ids)
      if (!index.has(id))
        invalid(`${table}.json.${id}`, "id is in use by the current run");
  }
}

function refreshAuxiliary(file: string) {
  if (file === "mythEquipment.json") refreshMythEquipment?.();
  switch (file) {
    case "combatFeelPresets.json": {
      const feel = tables.get(file) as typeof combatFeelJson;
      Object.assign(COMBAT_FEEL_PRESETS.telegraph, feel.telegraph);
      Object.assign(COMBAT_FEEL_PRESETS.qol, feel.qol);
      break;
    }
    case "survivalConfig.json":
      refreshSurvivalLoot?.();
      refreshFarmGrowth?.();
      refreshFarmClock?.();
      break;
  }
}

function publishCore(
  target: GameData,
  next: GameData,
  file: string,
  previous: typeof dataFiles.balance,
) {
  const { balance } = target;
  if (file === "balance.json") {
    const storage = balance.storage;
    const survival = balance.survival;
    mergeJson(survival, next.balance.survival, previous.survival);
    Object.assign(balance, next.balance, { storage, survival });
  }
  Object.assign(target, next, { balance });
}

export function applyDataUpdate(event: DataUpdate, session?: RunSession) {
  const file = event.path.slice("/src/data/".length);
  if (event.timestamp <= (revisions.get(file) ?? 0)) return;
  revisions.set(file, event.timestamp);
  try {
    if (event.error) invalid(file, event.error);
    if (typeof event.raw !== "string") invalid(file, "table was deleted");
    const previous = accepted.get(file);
    let parsed: unknown;
    try {
      parsed = JSON.parse(event.raw);
    } catch (error) {
      invalid(file, error instanceof Error ? error.message : String(error));
    }
    if (previous === undefined) {
      if (!Array.isArray(parsed) && !isRecord(parsed))
        invalid(file, "expected an object or array");
    } else if (
      Array.isArray(previous) ? !Array.isArray(parsed) : !isRecord(parsed)
    ) {
      invalid(
        file,
        Array.isArray(previous) ? "expected an array" : "expected an object",
      );
    }
    const staged = new Map(accepted).set(file, parsed);
    const inputs = structuredClone(runtimeTables(staged));
    const { data: candidate, files: resolved } = validateDataSnapshot(
      inputs,
      staged,
      (name, path) => {
        if (!Object.hasOwn(event.heroSheets, name))
          invalid(path, `missing hero PNG ${JSON.stringify(name)}`);
        return event.heroSheets[name];
      },
    );

    const oldData = loadGameData();
    const previousBalance = runtimeTables(accepted).balance;
    const oldWorld = previousBalance.world;
    checkActive(previousBalance, candidate, session);
    const geometryChanged =
      JSON.stringify(oldWorld) !== JSON.stringify(candidate.balance.world);
    // Validate world generation before publishing references. The current scene keeps its world.
    const rebuildWorld = geometryChanged || worldTables.has(file);
    const base = rebuildWorld ? getSystems() : undefined;
    const overrides = staged.get("worldOverrides.json") as WorldOverrides;
    const nextWorld = rebuildWorld
      ? generateWorld(candidate, undefined, overrides)
      : undefined;
    if (nextWorld) syncResidentSpawns(candidate, nextWorld, overrides);

    tables.set(file, mergeJson(tables.get(file), structuredClone(parsed)));
    accepted.set(file, parsed);
    if (Object.hasOwn(dataFiles, file.slice(0, -5)) || rebuildWorld) {
      const key = file.slice(0, -5) as keyof typeof dataFiles;
      if (Object.hasOwn(dataFiles, key) && dataFiles[key] !== tables.get(file))
        mergeJson(dataFiles[key], resolved[key]);
      publishCore(oldData, candidate, file, previousBalance);
      if (session?.eternal) {
        const data = session.sys.data;
        const { balance } = data;
        if (file === "balance.json") {
          const { clock, limits, starting } = balance;
          const { daySec, nightSec, runLimitSec } = clock;
          const { campLevel } = starting;
          const { activeEnemies, ...commonLimits } = oldData.balance.limits;
          Object.assign(clock, oldData.balance.clock, {
            daySec,
            nightSec,
            runLimitSec,
          });
          Object.assign(starting, oldData.balance.starting, { campLevel });
          Object.assign(limits, commonLimits);
          Object.assign(balance, oldData.balance, { clock, limits, starting });
        }
        Object.assign(data, candidate, { balance });
      }
    }
    if (base && nextWorld) base.world = nextWorld;
    simFeatures.publishData(file, tables.get(file));
    refreshAuxiliary(file);
    reportReload(file);
  } catch (error) {
    reportReload(file, error);
  }
}

export function installLegacyDataMirror() {
  if (!import.meta.hot) return;
  const hot = import.meta.hot;
  const onData = (event: DataUpdate) => applyDataUpdate(event);
  const notice = document.createElement("output");
  notice.className = "dev-standalone-hmr";
  notice.setAttribute("aria-live", "polite");
  let timer = 0;
  const unsubscribe = subscribeReloadStatus(() => {
    const status = getReloadStatus();
    if (!status) return;
    notice.classList.toggle("dev-hmr-ok", status.ok);
    notice.classList.toggle("dev-hmr-error", !status.ok);
    notice.textContent = status.ok
      ? `Hot reloaded ${status.file}`
      : status.detail;
    document.body.append(notice);
    window.clearTimeout(timer);
    if (status.ok) timer = window.setTimeout(() => notice.remove(), 2500);
  });
  void import("./inspector.css");
  hot.on("emberwood:data", onData);
  hot.dispose(() => {
    hot.off("emberwood:data", onData);
    unsubscribe();
    window.clearTimeout(timer);
    notice.remove();
  });
}
