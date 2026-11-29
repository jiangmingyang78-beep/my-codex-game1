import { CAMP_NOTE_TEXT } from "@/core";
import {
  contractRewardBonus,
  difficultyModifiers,
} from "@/systems/combat/difficultyContracts";
import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/beacon";
import type { ResultView } from "../ui/store";
import type { RunSession } from "./RunSession";
import { defeatGuidance } from "./defeatGuidance";
import { buildEternalResultView } from "./eternalResult";

function formatDuration(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m} m ${String(s).padStart(2, "0")} s`;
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
    return {
      ...buildEternalResultView(session, feedback.cause),
      advice: feedback.advice,
    };
  }
  const status = state.status === "playing" ? "dead" : state.status;
  const { title, epilogue } = sys.data.lore.endings[status];
  const { heat, rewardMultiplier } = difficultyModifiers(state);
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
