import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import { heroMaxHp } from "@/systems/itemEffects";
import { debugActions } from "./debugActions";
import { registerDefaultFeatures } from "./features/defaultFeatures";
import { loadGameData } from "./gameData";
import { isInkGestureCommand } from "./inkGestureCommand";
import { saveChecksum } from "./rleSaveCodec";
import { serializeRngStreams } from "./rngStreams";
import { isRecord } from "./saveMigration";
import type { Command, RunState, Systems } from "./types";

import type { Input } from "./commandTapeInput";
type TapeMode = "adventure" | "eternal";
export type Entry =
  | [number, "arena", number | null]
  | [number, "move", number]
  | [number, "attack" | "dash" | "interact" | "end", null]
  | [number, "ink", NonNullable<Input["inkAction"]>]
  | [number, "feature", NonNullable<Input["featureAction"]>]
  | [number, "stance", NonNullable<Input["torchStancePressed"]>]
  | [number, "item" | "runId" | "save", string]
  | [number, "contracts", string[]]
  | [number, "command" | "panel", Command]
  | [number, "view", Systems["spawnView"] | null];

export interface CommandTape {
  version: 1;
  chemistry?: 1;
  director?: 1;
  seed: number;
  mode: TapeMode;
  heroId: string;
  entries: Entry[];
}

export function computeStateDigest(
  state: RunState,
  data = loadGameData(),
): string {
  const { hero, inventory, weather } = state;
  return saveChecksum([
    hero.x,
    hero.y,
    hero.hp,
    simFeatures.modify(
      state,
      ATTR.maxHp,
      heroMaxHp(data, inventory, state.heroId),
    ),
    hero.hunger,
    state.survivalCondition?.temperature,
    hero.light,
    ...simFeatures.digest(state),
    Object.keys(state.enemiesById).length,
    Object.keys(inventory)
      .sort()
      .map((id) => [id, inventory[id]]),
    weather.weatherId,
    weather.remainingSec,
    state.day,
    state.phase,
    state.elapsedSec,
    state.status,
    serializeRngStreams(state),
  ]);
}

const commands: readonly Command["type"][] = [
  "craft",
  "craftBatch",
  "debug",
  "debugSpawn",
  "use",
  "interact",
  "equip",
  "boon",
  "read",
  "loadout",
  "allGear",
  "startCombat",
];

function validPayload(type: unknown, p: unknown) {
  switch (type) {
    case "arena":
      return p === null || (typeof p === "number" && p === p >>> 0);
    case "move":
      return (
        typeof p === "number" && Number.isInteger(p) && p >= 0 && p < 255 * 255
      );
    case "attack":
    case "dash":
    case "interact":
    case "end":
      return p === null;
    case "ink":
      return simFeatures.accepts("ink", p);
    case "feature":
      return (
        isRecord(p) &&
        typeof p.id === "string" &&
        simFeatures.accepts(p.id, p.action)
      );
    case "stance":
      return p === "dim" || p === "flare";
    case "item":
    case "runId":
    case "save":
      return typeof p === "string";
    case "contracts":
      return Array.isArray(p) && p.every((v) => typeof v === "string");
    case "command":
    case "panel":
      return (
        isInkGestureCommand(p) ||
        (isRecord(p) &&
          typeof p.id === "string" &&
          commands.some((k) => k === p.type) &&
          (p.type !== "debug" || debugActions.some((id) => id === p.id)) &&
          (p.type !== "loadout" || p.id === "standard" || p.id === "free") &&
          (p.type !== "allGear" || p.id === "all" || p.id === "none"))
      );
    case "view":
      return (
        p === null ||
        (isRecord(p) &&
          ["x", "y", "width", "height"].every((k) => Number.isFinite(p[k])))
      );
    default:
      return false;
  }
}

export function parseTape(raw: unknown, data = loadGameData()): CommandTape {
  registerDefaultFeatures();
  if (
    !isRecord(raw) ||
    raw.version !== 1 ||
    (raw.chemistry !== undefined && raw.chemistry !== 1) ||
    (raw.director !== undefined && raw.director !== 1) ||
    typeof raw.seed !== "number" ||
    raw.seed !== raw.seed >>> 0 ||
    (raw.mode !== "adventure" && raw.mode !== "eternal") ||
    typeof raw.heroId !== "string" ||
    !data.heroes.has(raw.heroId) ||
    !Array.isArray(raw.entries)
  )
    throw new Error("Invalid command tape header");
  let tick = 0;
  let boundary = false;
  for (const [i, e] of raw.entries.entries()) {
    if (
      !Array.isArray(e) ||
      e.length !== 3 ||
      !Number.isSafeInteger(e[0]) ||
      e[0] < tick ||
      !validPayload(e[1], e[2])
    )
      throw new Error(`Invalid tape entry ${i}`);
    const setup = ["contracts", "runId", "save", "arena"].includes(e[1]);
    if (
      (setup && e[0] !== 0) ||
      (!setup && e[0] === 0 && e[1] !== "panel" && e[1] !== "end") ||
      (e[1] === "end" && i !== raw.entries.length - 1) ||
      (e[0] === tick && boundary && e[1] !== "panel" && e[1] !== "end")
    )
      throw new Error(`Invalid tape order at ${i}`);
    boundary = e[1] === "panel";
    tick = e[0];
  }
  return raw as unknown as CommandTape;
}
