import { CAMP_NOTE_TEXT } from "@/core";
import {
  contractRewardBonus,
  difficultyModifiers,
} from "@/systems/combat/difficultyContracts";
import { getEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/dawn";
import type { ResultView } from "../ui/store";
import type { RunSession } from "./RunSession";
import { defeatGuidance } from "./defeatGuidance";

function formatDuration(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  return `${Math.floor(total / 60)} m ${String(total % 60).padStart(2, "0")} s`;
}

const eternalRecordLabels = {
  first: "First Eternal result",
  time: "New survival time record",
  kills: "New kill record",
  both: "New survival time and kill records",
} as const;

function buildEternalResultView(
  session: RunSession,
  cause: string,
): ResultView {
  const rt = getEternalRuntime(session.state);
  const record = session.eternalRecord;
  return {
    status: "dead",
    mode: "eternal",
    title: "The Eternal Trial Ends",
    cause,
    epilogue:
      "Fog swallowed the last lonely fire. The pines remember every second you held your ground.",
    stats: [
      ...(rt
        ? [
            {
              label: "Loadout",
              value:
                rt.loadoutMode === "free"
                  ? "Free selection"
                  : "Standard allowance",
            },
          ]
        : []),
      {
        label: "Time survived",
        value: formatDuration(rt?.combatElapsedSec ?? 0),
      },
      { label: "Enemies defeated", value: `${rt?.kills ?? 0}` },
      { label: "Boss waves", value: `${rt?.bossWaveCount ?? 0} times` },
      {
        label: "Best survival",
        value: formatDuration(record?.bestSec ?? 0),
      },
      { label: "Most kills", value: `${record?.bestKills ?? 0}` },
    ],
    notes: [],
    eternal: {
      newRecord: record?.newRecord ?? false,
      recordLabel: record?.improvement
        ? eternalRecordLabels[record.improvement]
        : undefined,
    },
  };
}

/** End-of-run summary for the result screen. */
export function buildResultView(session: RunSession): ResultView {
  const { state, sys } = session;
  const cause = session.lastCause;
  const feedback = defeatGuidance(
    state.status,
    cause,
    cause ? sys.data.enemies.get(cause)?.name : undefined,
  );
  if (session.eternal) {
    const { lantern = 0, ember_lantern = 0 } = state.inventory;
    const refill = "Refill your torch at the arena campfire.";
    const advice =
      cause !== "darkness"
        ? feedback.advice
        : lantern > 0 || ember_lantern > 0
          ? refill
          : `Choose an Iron Lantern to slow torch drain. ${refill}`;
    return {
      ...buildEternalResultView(session, feedback.cause),
      advice,
    };
  }
  const status = state.status === "playing" ? "dead" : state.status;
  const { title, epilogue } = sys.data.lore.endings[status];
  const { heat, rewardMultiplier, extinguishedDamageIntervalSec } =
    difficultyModifiers(state);
  const daylightTorchDefeat =
    status === "dead" &&
    cause === "darkness" &&
    state.phase === "day" &&
    extinguishedDamageIntervalSec !== null;
  if (daylightTorchDefeat) {
    feedback.advice =
      "Your contract makes an empty torch dangerous even in daylight. Refill in firelight or use a spare Resin Torch.";
  }
  const bonus = contractRewardBonus(state);
  return {
    status,
    title,
    epilogue,
    ...feedback,
    cause:
      status === "storm_lost"
        ? `The storm swallowed Emberwood after ${formatDuration(sys.data.balance.clock.runLimitSec)} without lighting the beacon.`
        : feedback.cause,
    stats: [
      { label: "Time survived", value: formatDuration(state.elapsedSec) },
      { label: "Days reached", value: `Day ${state.day}` },
      { label: "Campfire level", value: `Lv.${state.campLevel}` },
      {
        label: "Ember Seals",
        value: `${countBeaconSeals(state)} / ${BEACON_SEAL_IDS.length}`,
      },
      {
        label:
          session.resumedFromSave && heat === 0
            ? "Enemies defeated since loading"
            : "Enemies defeated",
        value: `${session.enemiesDefeated}`,
      },
      ...(heat > 0
        ? [
            {
              label: "Ember Contracts",
              value: `${heat} Heat · ×${rewardMultiplier.toFixed(2)}`,
            },
            {
              label: "Bonus meta progress",
              value: `+${bonus.kills} kills · +${bonus.consumables} consumables`,
            },
          ]
        : []),
    ],
    notes: session.meta.notes.map((id) => CAMP_NOTE_TEXT[id]?.title ?? id),
  };
}
