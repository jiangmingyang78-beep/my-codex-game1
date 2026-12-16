import {
  yukiHearthFuel,
  yukiHearthRange,
  yukiKnockAt,
} from "../systems/myth/mythEncounters.ts";
import { mythClaimedToday } from "../systems/myth/mythState.ts";

const protectionAdvice = {
  hearth: `The hearth protects you while it has at least ${yukiHearthFuel} fuel.`,
  talisman: `The hearth is below ${yukiHearthFuel} fuel. Visiting now spends 1 Ofuda Talisman.`,
  exposed: `No Ofuda Talisman. Raise hearth fuel to at least ${yukiHearthFuel} before visiting.`,
};

// Build only when a blizzard hint needs it, and retain the original row order.
let visitorOffsets;
function buildVisitorOffsets() {
  const offsets = [];
  for (let dy = -yukiHearthRange; dy <= yukiHearthRange; dy++) {
    for (let dx = -yukiHearthRange; dx <= yukiHearthRange; dx++) {
      const range = Math.hypot(dx, dy);
      if (range <= yukiHearthRange) offsets.push({ dx, dy, range });
    }
  }
  return offsets;
}

function findVisitorCell(run, day) {
  const { survival, survivalCamp: camp } = run;
  let best;
  let nearest = yukiHearthRange + 1;
  visitorOffsets ??= buildVisitorOffsets();
  for (const { dx, dy, range } of visitorOffsets) {
    if (range >= nearest) continue;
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
  return best;
}

export function createSnowVisitorHint(run) {
  let owner;
  let currentDay;
  let revision;
  let site;
  let shownSite;
  let shownProtection;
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
    }
    if (site) {
      const protection =
        survival.fuel >= yukiHearthFuel
          ? "hearth"
          : survival.stock.ofuda > 0
            ? "talisman"
            : "exposed";
      if (shownSite !== site || shownProtection !== protection) {
        hint.textContent = `Snow visitor at ${site.x}, ${site.y}. ${protectionAdvice[protection]}`;
        shownSite = site;
        shownProtection = protection;
      }
    }
    const hidden = !site;
    if (hint.hidden !== hidden) hint.hidden = hidden;
  };
}
