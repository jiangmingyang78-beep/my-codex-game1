# G3-B · Mill, roots and beacon
[Task](../prompts/g3b-weapons.md) · [G3-A](pack-g3a-weapons.md) · [Draft #99](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/99)
baseSha `647a5e30fe1d0771e0c136fd60447f241ddaf9ed` (main).
G3-A head `df298883f703dc1684808a4350df34af2d56ed65`. The owner's follow-up extends that draft.

## Playtest
- Default off. Use the page-local Vite fixture in tests/e2e/mechanisms.dev.spec.ts. No URL override.
- Take the canal plans in the old cellar. At old_mill_relay pull the silt stone (B2/B3).
- At camp choose ordinary repair (wood + stone) or the old channel (wood now, finish next camp day).
- The wood bell at the root ring (B5) previews valley and ridge using detached terrain and herdRoute.
- Previewing writes nothing. A separate choice emits one standard present.replant per camp day.
- Both sites can yield the same route. Only valley cover changes the opening at 100.
- Bring back the sluice fragment. The next past departure uses present.expand to open slot two.
- At final_beacon light the wick (B4/F1). Its tag takes one free slot on return. Confirm at the dais.
- Visit as deer and wait for dusk. The marked trail and text are read-only. No ecological reward.
- The old mill relay represents the canal head. No new map object, combat stat or ending requirement.

## Evidence boundaries
- New v6 actions use valley, presentDay and a mandatory parent, without timestamp or optional payload.
- Each click supplies one random intent ID. Its single child mech:<intentId>:0 is also the autosave txId.
- past.silt_cleared and past.wick_lit require plans and the active departure on that day.
- The cleared stone supplies route knowledge. present.route_started references that event.
- The ordinary canal repair result requires a later day once work starts. No early water or second charge.
- The past return must acquire beacon.wick as wick_tag after lighting. No weapon crosses eras.
- present.wick_confirmed requires that return. Neither a staged candidate nor a matching name suffices.
- Journal replay checks the verified prefix. v6 also checks publication IDs. Keep earlier events and receipts.
- A/B candidate, pending log, authenticated preview and first-frame confirmation use the existing writer.
- Seven probes cover candidate, pending, ticket, damage, rejected frame, manifest and lost acknowledgement.
- Disabled builds keep validation for saved histories. Optional playtest code loads only in development.

## Changed paths and lines (under src/frontend/src unless otherwise stated)
- adapters/ campActions.ts 153, campMechanisms.ts 89, campPanel.ts 151, futureAdapter.ts 83
- adapters/ liveWorld.ts 59, mechanismButtons.ts 163, mechanisms.ts 3, transitionCoordinator.ts 299
- adapters/ woodBell.ts 29, worldSession.ts 90, storage/manifest.ts 189, storage/publication.ts 149
- core/features/flags.ts 47, systems/combat/ mechWeapons.ts 119, weaponActions.ts 114
- timeline/ anchorHistory.ts 94, events.ts 273, types.ts 122, validate.ts 162
- game/world/ MechanismView.ts 124, PastAnchorView.ts 101
- features/forestEdge/view/ DeerView.tsx 119, ForestMap.tsx 178
- Root playwright.config.ts 94, scripts/check-production-build.mjs 63, tests/mechJourney.test.js 252
- Root tests/e2e/mechanisms.dev.spec.ts 82, docs/prompts/g3b-weapons.md 13, this pack 46

## Checks and gaps
- Linux Node 24.22.3 and pnpm 10.26.1. Focused 101/101. See draft for final gates and checkout.
- The browser fixture moves to walkable cells beside both anchors. Traversal and audio need human checks.
- Record choice distribution (no site over 70%) and path attribution (at least 50%) with denominators.
- Two distinct Prompt R reviewers and the owner decision remain pending. No merge or deployment.
