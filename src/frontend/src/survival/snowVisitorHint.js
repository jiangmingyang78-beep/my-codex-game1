import { mythClaimedToday } from "../systems/myth/mythClaims.ts";
import {
  yukiHearthRange,
  yukiKnockAt,
} from "../systems/myth/mythEncounters.ts";

function findVisitorCell(run, day) {
  const { survival, survivalCamp: camp } = run;
  let best;
  let nearest = yukiHearthRange + 1;
  for (let dy = -yukiHearthRange; dy <= yukiHearthRange; dy++) {
    for (let dx = -yukiHearthRange; dx <= yukiHearthRange; dx++) {
      const range = Math.hypot(dx, dy);
      if (range >= nearest || range > yukiHearthRange) continue;
      const x = camp.x + dx;
      const y = camp.y + dy;
      if (
        !yukiKnockAt(survival.seed ?? 0, day, x, y, range) ||
        run.navigation.solid(x, y) ||
        run.featureAt({ x, y })
      )
        continue;
      nearest = range;
      best = { x, y };
    }
  }
  return best;
}

export function createSnowVisitorHint(run) {
  let owner;
  let currentDay;
  let revision;
  let site;
  return (day, season, phase) => {
    const { survival, weatherMods, obstacleVersion } = run;
    const hint = run.$("snowVisitorHint");
    if (
      survival.generationVersion < 6 ||
      season.id !== "winter" ||
      phase !== "night" ||
      !weatherMods.blizzard ||
      mythClaimedToday(survival.myth, day, "yuki_knock")
    ) {
      if (!hint.hidden) hint.hidden = true;
      return;
    }
    if (
      owner !== survival ||
      currentDay !== day ||
      revision !== obstacleVersion
    ) {
      owner = survival;
      currentDay = day;
      revision = obstacleVersion;
      site = findVisitorCell(run, day);
      if (site)
        hint.textContent = `Snow visitor at ${site.x}, ${site.y}. Keep the hearth lit or spend 1 Ofuda Talisman for protection.`;
    }
    const hidden = !site;
    if (hint.hidden !== hidden) hint.hidden = hidden;
  };
}
