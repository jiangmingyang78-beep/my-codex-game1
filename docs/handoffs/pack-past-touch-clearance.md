# past-touch-clearance

- Task [past-touch-clearance](../prompts/past-touch-clearance.md) · baseSha `240517a459520e203c94dfbcf14f352bedcb0d54`
- Separate the past visit menu, quick slots and touch groups, including mirrored controls. Check 320×568, 390×844 and 640×360. A physical-coordinate tap on the enabled second slot must reach that slot and keep the visit active. Hold the touch directions, take the cellar blueprint using the live prompt and return deliberately. Preserve standalone controls. On short visits keep the scroll action clear of quick slots, next to sound and pause.
- CSS and production touch regression only. No changes to game commands, save or event contracts, flags, routes or gates.
- See the draft PR for the tested revision, local command results and any changes after this pack.
- Physical Android, independent review and owner acceptance remain pending. Check the automatic jobs before integration.
- Index pending. The owner excluded #135 paths including docs/AI_HANDOFF.md.

## Changed paths and line counts

- `src/frontend/src/game/ui/quickSlots.css` — 140
- `src/frontend/src/game/ui/touchControls.css` — 110
- `tests/e2e/past-touch-clearance.smoke.spec.ts` — 135
- `docs/prompts/past-touch-clearance.md` — 12
- `docs/handoffs/pack-past-touch-clearance.md` — 16
