# camp-touch-clearance

- Task [camp-touch-clearance](../prompts/camp-touch-clearance.md) · baseSha `240517a459520e203c94dfbcf14f352bedcb0d54`
- Use the existing narrow-screen flow for any coarse pointer, including 844×641, 1024×768, 1280×800 and 820×1180. At 844×390, align the right D-pad button with the viewport bottom. Attack and Interact must own their hit points, including after repair and return. At 390×844, tapping the former repair center again must spend no additional wood and start no trip. Preserve deliberate travel and desktop placement.
- CSS and production touch regression only. No changes to game commands, save or event contracts, flags, routes or gates.
- See the draft PR for the tested revision, local command results and any changes after this pack.
- Physical Android, independent review and owner acceptance remain pending. Check the automatic jobs before integration.
- Index pending. The owner excluded #135 paths including docs/AI_HANDOFF.md.

## Changed paths and line counts

- `src/frontend/src/survival/campTravel.css` — 61
- `tests/e2e/camp-touch-clearance.smoke.spec.ts` — 164
- `docs/prompts/camp-touch-clearance.md` — 12
- `docs/handoffs/pack-camp-touch-clearance.md` — 15
