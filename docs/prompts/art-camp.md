# art-camp

Repository: jiangmingyang78-beep/my-codex-game1
Original baseSha: 240517a459520e203c94dfbcf14f352bedcb0d54
Dependency: After 01.
Read AGENTS.md, docs/GOVERNANCE.md, docs/OWNER_DECISIONS.md, docs/prompts/README.md, docs/HANDOFF_PROTOCOL.md, docs/THEME_CONSTITUTION.md, docs/NARRATIVE_SPINE.md, DESIGN.md and docs/ci-pages.md. Verify the latest main, active drafts, owner grants, applicable rules and callers first. Reuse the assigned draft if it exists. Record the original baseSha and any integration base separately.

## Objective and acceptance evidence

Run pnpm assets:structures. Preserve 128x48, 16 px cells, eight columns, masks 1–15, isolated fallback and both gate orientations. Check open/closed gates, build preview, lit/unlit states and return from camp travel. Leave light strength and travel untouched.

Use the owner's three originals in references/day.png, night.png and blizzard.png, in the external owner kit. Day needs a jade river, asymmetric ink silhouettes, dappled ground and open passage. Night needs legible indigo woods, fire-facing highlights and cast shadows. Blizzard needs directional gusts, snow on upper surfaces and readable terrain near fire. Keep a teal hood, bed left, brazier center, chest right, fence above and path below in the fixture. No forced map changes. Preserve natural camera scale and existing HUD. Never ship these reference images. If absent, identify the missing visual evidence and defer visual sign-off.

## Allowed files and required inputs at baseSha

Maximum write scope including the review fix
- src/frontend/src/assets/survival/structure-sprites.LICENSE.txt
- tools/structure-art/build.mjs
- src/frontend/src/assets/survival/structure-sprites.png
- src/frontend/src/data/survivalStructureSheet.json
- src/frontend/src/game/textures/survivalStructureArt.ts
- src/frontend/src/game/textures/survivalCampProjectArt.ts
- src/frontend/src/survival/rendererStructures.js

Read also
- src/frontend/src/survival/rendererWorldScenery.js
- src/frontend/src/survival/campDaisArt.ts
- src/frontend/src/survival/terrainSprites.js
- tests/e2e/survival-structure-art.smoke.spec.ts

## Role, explicit task grants, locked interfaces and exclusions

Assigned lead for work/art-camp. Only use explicitly granted operations. If authorized for a draft, include docs/prompts/art-camp.md and docs/handoffs/pack-art-camp.md (at most 60 lines) in that same draft. Only the assigned integrator appends the single applicable index line. Additional dedicated tests may use tests/art-camp.test.ts and tests/e2e/art-camp.smoke.spec.ts when applicable. Check discovery. Do not edit other task files.
Owner authorized this separate branch, commit, push and Draft PR only. Never modify main, other drafts, workflow rules, baselines, timeouts, dependency locks, save format, event contract, simulation, collision, combat, economy, feature switches or input behavior. Keep existing routes and Canvas fallback. No redesign of other eras. No merge, tag, rerun, release or remote deletion under this card.
Keep PR #142 work/grass-sea-prototype isolated. Read its task, pack and dev-lab files at 69c07fb08b1565f30bf7c9cc67835b554756362b, compare the current head, preserve both Forest Edge indexed sprites and all lab files. Never import lab code into production. The lab is 320x180, the Survival canvas is 384x224. No new renderer. If a file outside scope is needed, report its exact path and finish unaffected work.

## Specific checks and expected results

Verify the objective above at native scale and in motion, including a negative control and the relevant missing-resource or recovery case.
Compare fixed seed, camera, pose and time against the original live baseline and previous integrated build. Check HUD at 1280x720, touch, reduced motion, flash disabled, forced Canvas and available WebGL. Label emulation. Preserve transparent edges, anchors, normal surfaces, caches, asset provenance and generated source parity. Report frame interval p50/p95 and asset deltas where affected. Apply existing budgets only.
Only for task art-baseline use E2E_TARGET=snow-night with the existing survival-feedback.visual.spec.ts entry, add only the fixture and new cases. Use --list then actually run the selected tests. Only for task art-grass reproduce node dev-lab/capture-meadow.mjs and node dev-lab/capture.mjs on the pinned lab separately, verify both formats, wake recovery and depth. Test production independently.
Verify all applicable AGENTS.md checks including typecheck, check, depcruise, validate:data, check:hygiene, test, build, production, bundle, related headless smoke and pnpm exec playwright test -c playwright.gate.config.ts. Reviewers inspect evidence within their actual grant. Never weaken assertions or reset snapshots.

## Deliverables, external blockers and affected steps

Return a Chinese summary with exact changed paths, evidence by testedSha, commands, environments, before/after captures, performance, known gaps, rollback and independent review status. Show actual CI job coverage and skips. Keep raw evidence outside Git. Require independent Prompt R for player-facing changes and owner visual acceptance. Missing checks remain unverified. Do not self-approve.
