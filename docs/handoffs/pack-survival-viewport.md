# [Survival viewport and CI follow-up](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/163)

2026-12-24 · baseSha 314ddf5596657a7223a5f4d0006b7347b6ade706
Restore canvas focus during play and reset scroll after world selection. Avoid scrolling when restoring camp tech focus.
Keep save formats, gameplay, reduced motion, the 15-second hop observation limit and all CI gates unchanged.

## Changed files
- src/frontend/src/survival/campTechPanel.js (172 lines)
- src/frontend/src/survival/survivalEntryModeChange.js (216 lines)
- tests/e2e/survival-winter-details.visual.spec.ts (214 lines)
- tests/e2e/adventure-cinderbrow-wren.smoke.spec.ts (158 lines)
- docs/AI_HANDOFF.md (41 lines)
- [docs/prompts/survival-viewport.md](../prompts/survival-viewport.md) (10 lines)
- docs/handoffs/pack-survival-viewport.md (21 lines)

## Evidence and next steps
The initial three-file patch passed local V2 checks and a 601-second automated survival run. See the PR for fingerprints.
[Production shard 1](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51691507125/job/159792339749) sampled perch instead of hop.
Observe each scene update during the short hop, including after motion resumes. No wildlife runtime change.
Independent technical review covered the initial patch. Final review, theme R and CI results belong in the PR or delivery.
Manual device play and owner acceptance are unverified.
