# Unify travel between camp, Adventure and the future deer

[Task](../prompts/camp-travel-contract.md) · baseSha e22e4ae8a98a78608c8bbec114ff426f39fe6586
Original stack on work/survival-wiring-split at 9e7361efc0c700c7d82d1bb0ee51d8110c3df146. Reviewer pending.

Share route validation, staging and recovery for both round trips. Test repeated input, committed URLs and refresh with unchanged events and relic receipts.
Preserve first-frame confirmation, the source freeze and save queue, v6 payloads, the existing Adventure page, form isolation and legacy routes.

The coordinator owns input and first-frame acknowledgement. campTravel delegates to existing storage/world and worldActions.descentFor, including earned items. Keep the [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) boundary and [history replacement](https://developer.mozilla.org/en-US/docs/Web/API/History/replaceState). No new persistence or renderer.

Windows Node 22.23.5, pnpm 10.26.1 frozen, uncommitted changes on upstream. Production build and six listed specs passed 17/17 with one worker and zero retries. Tests exercise both new and legacy entrances, restored camp, interrupted publication and invalid tickets. Full unit 1557/1557 and DST 8/8 passed.
Passed typecheck, check, depcruise, validate:data, check:hygiene, check:bundle and check:production. No physical device testing. Automatic checks and independent review pending.
Dependency budget against upstream passed at 0/0 warnings. Playwright gate passed 6/6 on desktop and emulated touch.

[Original production failure](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51386515095/job/158772380368) saw two poses. Follow the local Rimecrest Skunk precedent and await [media change](https://developer.mozilla.org/en-US/docs/Web/API/MediaQueryList/change_event) before advancing the [paused clock](https://playwright.dev/docs/api/class-clock).
On fc57a0e plus the test change, notification lagged the emulation call in 4/4 control trials. Both arms still saw three poses. CI cause remains unproven. Production Chromium passed 8/8 repeats and 4/4 combined Copperloop, Skunk and camp cases without retries.

Changed paths and line counts
- tests/e2e/forest-copperloop-inchworm.smoke.spec.ts (84)
- docs/SURVIVAL_MERGE.md (48)
- src/frontend/src/adapters/campTravel.ts (81)
- src/frontend/src/adapters/transitionCoordinator.ts (257)
- tests/e2e/camp-travel-contract.smoke.spec.ts (46)
- docs/AI_HANDOFF.md (33)
- docs/prompts/camp-travel-contract.md (10)
- docs/handoffs/pack-camp-travel-contract.md (26)
