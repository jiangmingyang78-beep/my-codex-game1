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
  let count = 0;
  let bossId = "";
  const enemies = state.enemiesById;
  for (const id in enemies) {
    if (!Object.hasOwn(enemies, id)) continue;
    const enemy = enemies[id];
    if (enemy.spawnId !== "eternal" || !enemy.boss || !(enemy.hp > 0)) continue;
    count++;
    bossId = enemy.enemyId;
  }
  if (!count) return "";
  const name =
    count === 1
      ? (sys.data.enemies.get(bossId)?.name ?? "Boss").replace(
          / \([^()]+\)$/,
          "",
        )
      : `${count} bosses`;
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
