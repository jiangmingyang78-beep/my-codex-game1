# survival-pack-width

- Task [survival-pack-width](../prompts/survival-pack-width.md) · baseSha `a507b2bc54973e0e35a66b06f42207783b33478c`
- Read survival.html, survival.css, shared/transparency.css and campPackUi.js. Add one import and scope wrapping to the pack recipe list. At widths 320, 360, 390, 640 and 844 verify names, costs, preview and batch actions without horizontal scrolling. Swipe to the last preview, check hit targets, unchanged stock, focus and resumed input. Stress long English and Chinese labels.
- See the draft PR for tested revisions, local checks, findings and remaining risks.
- Physical Android, independent review and owner acceptance pending. Check automatic jobs before integration.
- Index pending because docs/AI_HANDOFF.md overlaps other work.

## Changed paths and line counts

- `src/frontend/src/survival/main.js` — 121
- `src/frontend/src/survival/packNarrow.css` — 23
- `tests/e2e/survival-pack-width.smoke.spec.ts` — 71
- `docs/prompts/survival-pack-width.md` — 9
- `docs/handoffs/pack-survival-pack-width.md` — 15
