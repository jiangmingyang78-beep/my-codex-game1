# G3 · Prompt R recovery fixes
Owner follow-up to [#99](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/99) · [G3-B](pack-g3b-weapons.md)
baseSha `8f08e0ed40b9f7bcc971f9a0398ae15e8adce128` (main).

## Scope and verification
- R-01. A published light on the active trip requires one wick on return, even without the optional module.
- R-02. A paid channel remains dry until a later camp day. Fallback completion costs nothing.
- R-03. Owner decision pending. The v6 transaction has an ID, revision and digest.
  Later saves overwrite the original shard checksum. Events omit the original command batch boundaries.
  Retry rejects a swapped payload. A later confirmation exposes a replaced light on replay.
  A standalone light swapped for a valid pull still passes a repacked manifest. See draft for the probe.
- R-04. Only development fixtures can expand slots automatically. Keep history and recovery in production.
- R-05. The night path reads confirmation from a verified journal. No caller-supplied label grants it.
- R-06. Exercise disabled reload, once-only return, paid work, conflicting retries and legacy wick names.
- Focused Node runner passed 111/111. See draft for final gates, browser evidence and outstanding checks.
- No change to flag defaults, save schema, endings, combat values, G1/G2 or the shared handoff index.
- Two independent Prompt R reviews and owner adjudication pending.

## Changed paths and line counts
Paths relative to src/frontend/src unless otherwise stated.
- adapters/ campActions.ts 152, campPanel.ts 157, campText.ts 67, liveWorld.ts 66, mechanisms.ts 3
- adapters/ storage/publication.ts 150, transitionCoordinator.ts 298, worldActions.ts 82
- systems/combat/ mechWeapons.ts 117, weaponActions.ts 83, timeline/anchorHistory.ts 100
- Root scripts/check-production-build.mjs 66, tests/e2e/mechanisms.dev.spec.ts 109
- Root tests/mechJourney.test.js 299, tests/mechWeapons.test.js 171
- Root docs/handoffs/pack-g3-prompt-r-findings.md 26
