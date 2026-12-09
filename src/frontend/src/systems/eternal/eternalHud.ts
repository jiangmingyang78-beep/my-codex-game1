import type { RunState, Systems } from "@/core/types";
import { loadoutOptions, loadoutQuotas } from "./eternalLoadout";
import { type EternalHud, getEternalRuntime } from "./eternalRuntime";
import { eternalHpMultiplier } from "./eternalSpawn";

function formatEternalClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  return `${String(m).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Read-only HUD/panel model of the eternal run; null for ordinary runs. */
function arenaBossStatus(state: RunState, sys: Systems): string {
  const bosses = Object.values(state.enemiesById).filter(
    (enemy) => enemy.spawnId === "eternal" && enemy.boss && enemy.hp > 0,
  );
  if (!bosses.length) return "";
  const name =
    bosses.length === 1
      ? (sys.data.enemies.get(bosses[0].enemyId)?.name ?? "Boss").replace(
          / \([^()]+\)$/,
          "",
        )
      : `${bosses.length} bosses`;
  return `. In the arena: ${name}.`;
}

export function buildEternalHud(
  state: RunState,
  sys: Systems,
): EternalHud | null {
  const rt = getEternalRuntime(state);
  if (!rt) return null;
  const prep = rt.phase === "prep";
  const prepLeft = Math.ceil(rt.prepRemainingSec);
  const bossIn = Math.max(0, rt.nextBossSec - rt.combatElapsedSec);
  const quotas = loadoutQuotas(state, sys);
  const options = loadoutOptions(state, sys);
  const unowned = options.length - quotas.weapon.used - quotas.gear.used;
  const tier = Math.floor(rt.combatElapsedSec / 60) + 1;
  const hpScale = eternalHpMultiplier(rt.combatElapsedSec);
  return {
    phase: rt.phase,
    prepRemainingSec: prepLeft,
    combatSec: rt.combatElapsedSec,
    kills: rt.kills,
    bossInSec: bossIn,
    bossWave: rt.bossWaveCount,
    loadoutMode: rt.loadoutMode,
    pendingPicks: Math.min(rt.pendingPicks, unowned),
    clockText: prep
      ? "Preparing"
      : `Survived ${formatEternalClock(rt.combatElapsedSec)}  ·  Defeated ${rt.kills}`,
    threatText: prep
      ? "The fog is gathering"
      : `Threat ${tier}: enemy HP ×${hpScale.toFixed(2)}`,
    objective: prep
      ? `Choose your gear before combat (${prepLeft}s left).`
      : `Next boss wave in ${formatEternalClock(Math.ceil(bossIn))}${arenaBossStatus(state, sys)}`,
    options,
    weaponQuota: quotas.weapon,
    gearQuota: quotas.gear,
  };
}
