import wolf from "../../data/forms/wolf.json";
import type { FormDef } from "../formDef";
import { integer } from "../records";
import type { Ecology } from "./futureEcology";

const { form, ecology, combat } = wolf;
if (
  form.physicsLayer !== "ground" ||
  combat.attackKey !== false ||
  combat.damage !== false ||
  combat.drops !== false
)
  throw new Error("expected noncombat ground wolf");

export const wolfForm: FormDef = { ...form, physicsLayer: form.physicsLayer };

function capacity(cover: number, min: number, max: number) {
  return Math.max(min, Math.floor((cover * max) / 100));
}

// Replay end-of-day futureEcology snapshots. A final snapshot alone cannot
// reconstruct earlier cover after logging, replanting or capped regrowth.
export function wolfEcology(
  flags: { readonly wolf: boolean },
  history: Ecology | readonly Ecology[],
) {
  if (!flags.wolf) return null;
  const days: readonly Ecology[] =
    "presentDay" in history ? [history] : history;
  if (!days.length) throw new Error("missing wolf history");
  const { minDeer, maxDeer, minWolves, maxWolves } = ecology;
  let deer = ecology.initialDeer;
  let wolves = ecology.initialWolves;
  let territoryCover = 0;
  let day = 1;
  let seq = 0;
  for (const [index, snapshot] of days.entries()) {
    if (snapshot.worldId !== days[0].worldId || snapshot.presentDay !== day)
      throw new Error("expected consecutive days in one world");
    integer(snapshot.appliedEventSeq, seq);
    seq = snapshot.appliedEventSeq;
    const { cover } = snapshot.zones.valley;
    integer(cover, 0, 100);
    if (days[index + 1]?.presentDay === day) continue;
    day++;

    territoryCover = cover;
    const k = capacity(cover, minDeer, maxDeer);
    const limit = capacity(territoryCover, minWolves, maxWolves);
    // Recruitment and predation use yesterday's populations. A pack adjusts
    // by one toward the prey supply, subject to the new territory limit.
    const recruitment = 1 + Math.ceil(deer / 3);
    const change = Math.sign(Math.ceil(deer / 4) - wolves);
    deer = Math.max(minDeer, Math.min(k, deer + recruitment - wolves));
    wolves = Math.max(minWolves, Math.min(limit, wolves + change));
  }
  const path =
    territoryCover >= 50
      ? (["den", "grove", "edge"] as const)
      : territoryCover > 0
        ? (["den", "grove"] as const)
        : (["den"] as const);
  return {
    path,
    territoryCover,
    deerDensity: deer / maxDeer,
    wolfDensity: wolves / maxWolves,
  } as const;
}
