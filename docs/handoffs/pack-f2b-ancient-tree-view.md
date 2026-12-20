# F2-B · Root Veins in the deer view
Owner task on `feat/f2b-ancient-tree-view` · [index](../AI_HANDOFF.md) · [F2-A](pack-f2a-ancient-tree.md)
baseSha `2160e92f2c1d70f0c85e907c0507d1f7ce83cb7d` (main).

## Scope and boundaries
- The exported ancientTree constant is false. The same constant feeds world defaults and gates the deer card.
- Rebuild valley ecology from the verified journal and camp day. Memoize by both inputs.
- The shelterbelt seed of 100 and local forest clock do not determine root growth.
- I1: describe cover only. No inference of irrigation, felling history or a witnessed observation.
- I2: keep a shared forked trunk and hand-laid stone ring across all three silhouettes.
- I3: no runtime override. Only the test page replaces the Vite flag module.
- No interaction, reward, combat, sound, new event, save format, adapter or balance change.

## Files
- src/frontend/src/core/features/flags.ts 45
- src/frontend/src/features/forestEdge/view/DeerView.tsx 94, AncientTreeCard.tsx 57, deerText.ts 54
- tests/e2e/world-v6.dev.spec.ts 295, docs/AI_HANDOFF.md (+1), this pack

## Local evidence
- Linux, Node 24.24.0, pnpm 10.26.1, isolated Chromium 147.0.7727.0. Candidate on baseSha.
- Passed typecheck, check, validate:data, check:hygiene, depcruise, depcruise:budget against baseSha, knip, build, check:production and check:bundle.
- Targeted units 34/34, full 1380/1380. Production future-deer 1/1 and desktop/touch gate 6/6.
- E2E_TARGET=development pnpm exec playwright test world-v6.dev.spec.ts -g 'Root Veins' passed.
- Disabled card absent. At 740x360, three enabled variants retain ring and fit. Fixture saves camp events only.
- All 56 disabled dist JS files: zero Root Veins / 根脉 / 护根石圈 or F2-A descriptions (literal and escaped).
- Pending independent Prompt R, Chinese visual review, device play and player interpretation. No full E2E.
