# survival-secondary-pause

- Task [survival-secondary-pause](../prompts/survival-secondary-pause.md) · baseSha `a507b2bc54973e0e35a66b06f42207783b33478c`
- Read inputKeyboard.js, heldKeys.js and hudOverlay.js. Support a second touch on Pause during a directional hold. Use the existing pause and input reset path. Release in either order, deduplicate a compatibility click and verify stillness after resume until fresh movement. Cancel on drag-out, cancellation, capture loss or blur. Keep native mouse, keyboard and single-touch behavior.
- See the draft PR for tested revisions, local checks, findings and remaining risks.
- Physical Android, independent review and owner acceptance pending. Check automatic jobs before integration.
- Index pending because docs/AI_HANDOFF.md overlaps other work.

## Changed paths and line counts

- `src/frontend/src/survival/inputGameControls.js` — 271
- `tests/e2e/survival-secondary-pause.smoke.spec.ts` — 89
- `docs/prompts/survival-secondary-pause.md` — 9
- `docs/handoffs/pack-survival-secondary-pause.md` — 14
