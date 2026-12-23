# The winter marks · optional Old Cellar descent

Design proposal only. Past / Adventure asks how the disaster unfolded. The player follows the marks left by a seasonal water release and the later mill diversion (B2–B3). Pillars are trace, choice and echo. Knowledge can travel. History stays fixed.

Use the approved [constitution v1.0](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/fde7f24fa1e8f6e0a17c0c0029b68921eff0ea26/docs/THEME_CONSTITUTION.md) and [signed spine v1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/fde7f24fa1e8f6e0a17c0c0029b68921eff0ea26/docs/NARRATIVE_SPINE.md). The v1.1 drafts recast modes as regions or chapters. This proposal needs no such change. Keep camp travel on the existing Adventure page and preserve direct entry. No Survival seed-map port or new standalone feature.

## What exists

| Area | Reuse and boundaries |
| --- | --- |
| World trip | [Past adapter](../src/frontend/src/adapters/pastAdapter.ts) checks the living hero, coordinates and HP. [Old cellar](../src/frontend/src/adapters/pastAnchor.ts) requires a nearby native inspection while playing and checks existing knowledge. The object in [regions](../src/frontend/src/data/regions.json) is a story prop. There is no dungeon transition in that interaction. |
| Adventure routes | [Migration inventory](SURVIVAL_MERGE.md) distinguishes the connected camp edge from legacy routes. Frozen Brook offers ice and cart clues, Burnt Caravan resin, Deep Woods and Herbalist Hollow marsh and medicine, Blackened Outpost mirror lamps. Old Mill and Frost Ridge supply the designated seals. Preserve Ice Gorge's historical seal and the eastern beacon ending under [D1–D6](OWNER_DECISIONS.md#task-09). This excursion grants no seal, win, hero unlock or required core. |
| Combat | [Rotten Woodcutter](../src/frontend/src/data/enemies.json) is a local melee construct. Reuse its telegraph, damage and ordinary drops inside the descent. [Director](../src/frontend/src/core/adventureDirector.ts) already reads light, cold, nearby threats and health. No new animal or boss. |
| Build choices | [Loot](../src/frontend/src/systems/combat/loot.ts) calls [Adventure rewards](../src/frontend/src/systems/combat/adventureBoonRewards.ts) for elite or peak offers. Offers and picks request saves. [Existing boons](../src/frontend/src/data/emberBoons.json) include longer flares and a faster stride while flaring. These hooks do not provide rooms or automatic rollback. |

## One run, proposed additions

1. From the present camp depart for the past. At the cellar preserve the existing inspect action and offer a separate optional descent. Show the return point, hero condition, and which supplies are temporary. Declining leaves the complete current blueprint route intact.
2. At the stair, choose a lit short gallery or a longer side passage with a visible fuel cache. Draw each layout from hand-authored, traversable variants once per attempt. Both lead to the same pump room. Place the winter notches on both paths. Show their shape and an inspectable text description.
3. In the pump room a woodcutter blocks the narrow way. Dodge its windup to reach the side wheel or fight for room. Turning the wheel opens an interior grate for this run only. The dry channel beyond points toward the mill. A side alcove holds an optional elite variant. Clearing it uses the existing boon offer once. Spend the resulting build on the return passage or bypass the alcove and conserve light.
4. At the welded gate compare the winter notches with the channel direction on the plan. Match the release line to its notches to complete the descent. A mismatch leaves both clues available. A cleared room alone never completes it. The gate remains welded. No historical water is redirected.
5. Take the short return passage past a final construct to the original cellar threshold. Inspect the actual prop there to record the plans if still missing. Return to the present using the existing trip. A repeat visit can complete the puzzle with the prior plans and earns no duplicate relic.

A possible run takes the fuel detour, avoids the first fight, wins a longer flare in the alcove and uses it to cross the last passage. Another takes the short route and skirts both fights. Layout and offers vary, while the evidence and exit remain reachable without a particular roll. The chamber and boon precedent is documented in [Supergiant's shipped update](https://www.supergiantgames.com/blog/hades-the-nighty-night-update-patch-notes/). Reuse only the pattern and Emberwood's own mechanics.

## Stakes and persistence

| Outcome | Proposed handling |
| --- | --- |
| Exit after solving | Keep the completed comparison in the current run summary. Restore the living entry hero at the threshold. Drop all temporary loot, boons and damage. The existing inspection alone grants durable knowledge. |
| Voluntary retreat | Allow withdrawal at every room, including with a pending offer. Discard the attempt and return to the same entry hero. Leave the normal return-to-camp action available. |
| HP depleted | End the excursion immediately and forfeit its contents and progress. Restore the living threshold checkpoint. Never submit a dead hero to the adapter, replace a world save with an empty run or revoke earned knowledge. |
| Reload or storage failure | Resume the same room, hero, choices, enemies, pickups and pending offer. Preserve the last published checkpoint on failure and let the player retry. Reopening the same attempt cannot reroll it or pay twice. |

New work includes authored interiors, a reversible excursion separate from the canonical hero, isolated random state using [existing streams](../src/frontend/src/core/rngStreams.ts), and persistence for the active attempt and resolved outcomes. Before implementation specify atomic recovery with the world save owner, including stale tabs and failing writes. No save schema, timeline event or observation change is authorized here.

## What reaches the present

[One real inspection](../tests/e2e/past-anchor.smoke.spec.ts) records past.knowledge_discovered for sluice and one sluice_fragment receipt. The camp can read the winter marks, welded gate and mill channel. The player can keep materials or repair the canal for one wood and one stone. In the future, take the noncombat deer to the east bank and deliberately observe the dry or flowing channel. The human-built channel remains recognizable in either state. Keep this [existing cycle](../tests/e2e/first-cycle.smoke.spec.ts) independent of descent success. Travel alone proves no sighting.

## Future validation

- Exercise both travel and direct entry, each route and the noncombat bypass. Require a reachable comparison with no elite reward. Preserve attack timing, readable telegraphs, touch and keyboard input, reduced motion and text cues alongside the ice-blue marks.
- Replay fixed seeds through reward selection, retreat, defeat, reload and completion. Compare pre-entry hero, inventory, device unlocks and prior wins after exit. Reject duplicate claims across stale tabs. Interrupt writes before and after inspection and return.
- Re-run the linked anchor and cycle scenarios plus [deer observation](../tests/e2e/future-deer.smoke.spec.ts). Compare unmodified and repaired channels, repeated trips and a world with prior plans. Keep neutral feedback, no moral score, and no causal verdict in the UI. Seek independent theme review before player-facing implementation merges.
