# The winter notch

Design proposal for the camp's future deer trip. No new event, save field,
achievement, reward or independent Forest Edge feature. Use the effective
[v1.0 constitution](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/fde7f24fa1e8f6e0a17c0c0029b68921eff0ea26/docs/THEME_CONSTITUTION.md)
§§5–7 and the [narrative spine](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/fde7f24fa1e8f6e0a17c0c0029b68921eff0ea26/docs/NARRATIVE_SPINE.md)
B2–B3. The era amendment remains a proposal.

## One visit

Enter **Future · Deer** from camp. The deer is a browsing herbivore moving
between cover and feeding grounds. The player can walk, run or follow **East bank**.
Keep the existing option to return immediately. No attack, damage, hunting or
consumable is involved. Local dawn advances neither the camp nor the repair.

1. At the canal, show a hand-cut gauge on the bank. A new binding crosses
   an older cut, a trace of people still tending the bank. Use the same post
   on both visits. Do not label the flow or show the inspection text on arrival.
2. On **Observe** near (31, 10), retain the existing dry or flowing line.
   Add one understated detail under it, tied to the live canal projection.

   * Dry — “A loop of rush cord holds the split post together. Dust fills the lowest notch.”
   * Flowing — “A loop of rush cord holds the split post together. A reed taps the lowest notch.”

3. Wait for dusk or leave. In the intact belt, hoofprints turn through the western
   meadow. In the opening, the herd moves toward the garden, stopping at the
   fence approach if fenced. Keep the existing herd text separate. Neither a
   herd sighting nor a second inspection is required to return.
4. On returning to camp, leave the current receipt intact. A later visit starts
   with the detail hidden. A player who repaired the canal first sees only
   the flowing variant. No forced dry flashback or claim of a prior visit.

## What passes between eras

Past sluice discovery yields the ancient plans. In the present the player may
use the plans and required resources to repair the canal. On future entry
the repaired landmark determines flowing water and reeds. The optional
new close detail makes that change visible beside a familiar gauge. The winter
cut echoes the seasonal markings on the plan. The deer never explains the mill,
assigns blame or changes history. The dry route remains playable and repair
stays available from camp. No failure or score depends on the water level.

The shelterbelt is a separate control. Valley cover below 100 opens the east
route. Repairing the canal alone must never move the herd. A dawn in the
forest cannot close the gap. Do not attach the tracks to B3.

## Reuse and additions

* Reuse [entry projection and canal observation](../src/frontend/src/adapters/futureAdapter.ts),
  [animal movement and herd route](../src/frontend/src/features/forestEdge/sim/deer.ts),
  [deer controls](../src/frontend/src/features/forestEdge/view/DeerView.tsx)
  and [current English lines](../src/frontend/src/features/forestEdge/view/deerText.ts).
  Keep the same camp-bound world identity. Direct forest launch is insufficient.
* Proposed additions only — one shared gauge illustration, its dust and reed
  variants and the two English lines. Show one detail alongside the existing
  active observation. Avoid any durable “seen” flag, new graph edge or map unlock.
* Preserve [D7 and F0-E](OWNER_DECISIONS.md). The current interaction checks
  proximity and produces at most one canal command per departure. An old
  receipt cannot establish proximity, which detail appeared or whether the
  player saw deer. Do not backfill evidence from a later repair.

## Future verification

Extend [future deer](../tests/e2e/future-deer.smoke.spec.ts) and
[first cycle](../tests/e2e/first-cycle.smoke.spec.ts) after approval. Exercise
dry and flowing states with each belt condition on keyboard and touch.
Check off-bank Observe, arrival without inspection, repeated Observe, reload
in the same trip, return without inspection, re-entry and recovery after repair.
Expect no duplicate event, extra transfer or combat input. Check the binding
at small scale and distinguish dust from a reed without relying on color.
Keep graph features off. Require independent Prompt R before shipping content.
