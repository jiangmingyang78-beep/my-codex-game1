# Region rollout from the present camp

Planning only. [Assignment](prompts/region-rollout-plan.md) · [Pinned evidence](handoffs/pack-region-rollout-plan.md) · [Migration inventory and existing test links](SURVIVAL_MERGE.md) · [Owner decisions](OWNER_DECISIONS.md)

The original plan assumes a single Survival camp, travel through Adventure and Forest Edge with world identity, and direct URLs with separate saves. These assumptions, the order of packs and the exit checks below apply to this rollout. They do not establish universal requirements for future designs. No status, flag, save, endpoint, workflow, echo, signal, reward or victory condition changes here.

Use the [owner record](OWNER_DECISIONS.md) and [inventory](SURVIVAL_MERGE.md) when a proposal changes those assumptions. P1, P2 and P4 govern different questions. P5 governs replacement evidence. P6 governs URL handling. A revised route need not reproduce this allocation of areas, code paths or test filenames. Retain the obligations that still apply, including verified discovery and travel isolation.

## Work allocation

Paths below start at `src/frontend/src/` unless prefixed by `tests/` or `docs/`. Each row names a prospective pack and its sole writer. Assign one implementer per pack before starting. The lead is the only writer of all shared files, including registrations requested by other packs. Return integration requests in each pack's handoff with the input, expected output and failing case.

| Owner | Exclusive shared files and duties |
| --- | --- |
| Lead, travel | `adapters/campTravel.ts`, `adapters/transitionCoordinator.ts`, `adapters/storage/world.ts`, `adapters/worldActions.ts`, `adapters/pastAdapter.ts`, `adapters/futureAdapter.ts`, `adapters/launchIntent.ts`. Preserve unpublished candidates, first-frame confirmation, recovery and existing receipts. |
| Lead, entry | `adapters/campPanel.ts`, `adapters/worldMenu.ts`, `adapters/worldText.ts`, `adapters/frozenBrook.ts`, `core/features/flags.ts`. Expose approved routes only after integration tests. |
| Lead, shared data and tests | `data/regions.json`, `data/forestEdge.json`, `data/forestWater.json`, `systems/world/dawn.ts`, `systems/world/collision.ts`, `features/forestEdge/sim/{commands,state,save}.ts`, existing fixtures and shared specs, `docs/SURVIVAL_MERGE.md`, `docs/AI_HANDOFF.md`. Serialize these edits. Keep data and storage read-only by default. |

For each active ID below reserve `tests/e2e/region-<id>.smoke.spec.ts` and `tests/region-<id>.test.ts` for its own tests, plus the matching English prompt and pack. Reserve `adapters/regions/<id>.ts` only when a distinct entry adapter is needed. These are proposed paths. Reuse existing movement when sufficient. All other paths are read-only to pack writers. Request a separate owner for any unlisted shared change before editing. Each future pack needs its own authorization, isolated branch and draft.

## Scheduling and evidence

Start the four foundation checks together on one verified integration revision containing A, D and J. J's original Actions merge included D's test follow-up before J's branch contained it. The updated stack includes that change directly. Verify the actual integrated revision before evaluating parity. The lead records the exact revision before each wave. A dependency in the tables means passing upstream evidence. It does not add a gameplay requirement. Ready siblings may proceed concurrently. A failed pack blocks its dependents only.

| ID | Inventory row | Acceptance before dependents start |
| --- | --- | --- |
| travel | 营地与往返 | Replay [round trips](../tests/e2e/camp-travel-contract.smoke.spec.ts) and [interrupted travel](../tests/e2e/world-transitions.smoke.spec.ts). Check the repaired dais, channel, both eras, refresh during transition, duplicate input and single settlement. |
| isolation | 独立生存 | Verify seed restore, map receipts and pause/focus at `/survival.html`. Compare storage before and after a different camp trip. Neither slot may acquire the other's data. |
| anchor | camp_edge | Verify `lin_old_cellar` through [Past](../tests/e2e/past-anchor.smoke.spec.ts). Collect, reload, revisit and confirm a single blueprint and receipt. Keep hero choice and device unlocks. |
| brook | frozen_brook | Retain [J](../tests/e2e/frozen-brook-camp.smoke.spec.ts), original ice tests, boot differences, cart inspection, failed first frame and return. Keep [echo](frozen-brook-echo.md) on hold. |

### Past

All Past packs require travel, isolation, anchor and brook. Read [entries](../src/frontend/src/data/regions.json), [gateAccess](../src/frontend/src/systems/world/dawn.ts) and [landing validation](../src/frontend/src/adapters/frozenBrook.ts). Brook rejects gated targets. For gates, walk the playable approach, exercise the original interaction and check collision before and after opening. Never spawn behind a closed gate. Test below and at the required Adventure camp level. For ungated paths check geography separately from level metadata. Preserve combat, drops and D4 unlocks.

| ID | Region | Extra dependencies | Acceptance on the real Adventure map |
| --- | --- | --- | --- |
| caravan | burnt_caravan | none | Level 1. Try the resin barrel out of reach and in reach. Check consumption and the fire cloak journal at `corvus_fire_cloak_log` after return. |
| mill | old_mill | none | Level 2, `old_mill_gate`. Verify the relay, anvil, pickup of `old_mill_ember_seal`, objective advance and reload without duplicate pickup. |
| woods | deep_woods | none | Level 2. Walk the frost marsh boundary, check collision, `deep_woods_relay` and `suheng_basket`. Require a playable route beyond LDtk conversion tests. |
| hollow | herbalist_hollow | none | Level 2. Exercise both sides of the marsh, snail activity and `hollow_mortar`. Verify the return path. Pair with woods for a continuous traversal after both pass. |
| gorge | ice_gorge | mill | Level 2 and mill seal, `ice_gorge_gate`. Test guards, relay and historical seal. Reject substitution for either designated seal under D6. |
| outpost | blackened_outpost | mill | Level 2 and mill seal, `outpost_gate`. Verify the last mirror lamp and page 17, including a reload between them. |
| ridge | frost_ridge | mill | Level 2 and mill seal, `frost_ridge_gate`. Compare storm drain with and without equipment, check summit guardian and retain `summit_ember_seal` after reload. |
| beacon | beacon | ridge, gorge | Level 3, `beacon_gate`. Reject each missing seal and historical substitutions. Preserve old wins. Under D1 verify the selected observatory interaction and protect existing seal progress. Keep Keeper defeat and Beacon Core optional under D2. The seal and alignment checks apply only while those mechanics are in use. |

### Future and standalone expedition

Require travel and isolation for this track. Source files below are in [Forest Edge simulation](../src/frontend/src/features/forestEdge/sim). [Future inspection](../src/frontend/src/adapters/futureAdapter.ts) accepts deer. Keep human work, tools and construction in the expedition. Verify their existing effects separately from what deer may observe. If no approved projection exists, leave the corresponding camp behavior pending. A standalone pass alone cannot close a migration row.

| ID | Inventory row | Extra dependencies | Source and acceptance |
| --- | --- | --- | --- |
| bank | 未来东岸 | none | `deer.ts`. Dry and flowing channel, distance boundary, deliberate observation versus simple arrival, independent clock, noncombat and return. |
| legacy | 探险传承 | none | `legacy.ts`, `save.ts`. Inherit and restart, interrupt and resume, reject a stale tab write and preserve expedition and camp slots. |
| cabin | 木屋与伐木点 | bank, legacy | `expeditionMoves.ts`, `wildlife.ts`. Check logging choice, dusk boundary, night wolf pressure if retained under D5a and dawn recovery. Deer cannot log or fight. |
| garden | 花园与林下 | bank, legacy | `terrain.ts`, `ecology.ts`. Verify fences, fern and berry collisions, harvest, reload and visible state. |
| lookout | 瞭望台与南岭 | bank, legacy | `expeditionMoves.ts`, `fieldNotes.ts`. Reach both places, compare tracks, release keyboard and touch input without drift. |
| shores | 河岸与小岛 | bank, legacy | `shore.ts`, `shoalActions.ts`. Test north shoal and south reeds at both tide limits, blocked crossings and island departure forecast. |
| cavern | 地下河 | shores | `cavern.ts`. Use both entrances, check rope, night guidance, depth and restored position after an underground reload. |
| weir | 芦苇堰与回湾 | shores | `backbay.ts`, `waterState.ts`. Verify both branches, next flow, backflow, insufficient wood and successful nursery construction. |
| habitat | 栖息地 | garden, weir | `shoreHabitat.ts`, `bayBirdHabitat.ts`. Check north slope, south hollow, stream berries and south meadow across growth and bird windows. Distinguish wildlife activity from human traces. |

### Held work

| Inventory row | Release condition |
| --- | --- |
| 溯源图谱、古树与灯塔 | Lead keeps defaults off. After travel and bank, require separate authorization, read-only evidence with flags on and absence from disabled output. Preserve D7 observations. |
| 狼与鸟 | After bank, separately approve form access. Verify disabled routes and enabled scent, territory, flight and canopy without combat or changes to deer. |
| 机制武器 | After anchor, separately approve flag testing. Keep artifact meaning, existing combat and disabled isolation. |
| Eternal | Owner decision outstanding. Preserve existing entry and loadout. No migration pack scheduled. |

## Per-pack exit and rollback

These checks cover the original camp migration. For a separately approved replacement or retirement, apply the corresponding inventory conditions to each affected behavior. An old and new path that cannot coexist need evidence on their respective revisions. Unaffected behavior remains subject to regression checks.

1. Compare the legacy and camp paths on one build with desktop keyboard and emulated touch. Capture the route, visible result, a blocked action and recovery. Report physical devices separately. Keep the three original URLs, queries and fragments working.
2. For travel, verify the same world and form before and after return, reload at both ends, interrupted publication, duplicate committed URLs, receipt identity and deterministic replay. Do not reset saves. Record what changed and what remained isolated.
3. Lead checks discovery in unit and Playwright lists, old and new cases, applicable [integration checks](../AGENTS.md), [production and budget gates](ci-pages.md), defaults, dynamic assets and independent Prompt R for player-facing work. Compare the same build inputs. Record skipped jobs separately.
4. Update only the affected inventory rows with PR, tested revision and new-entry evidence. If a check fails, keep the previous working route, withhold the candidate entry and preserve both saves and all legacy tests. Recheck dependent paths on the corrected revision. Switching or removing an old route requires separate owner approval.
