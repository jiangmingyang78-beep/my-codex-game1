# Hero portrait delivery

[Assignment](../prompts/optimize-hero-portraits.md) · baseSha `61628f58ae5c4a8565126d88b30aa053b40ec8ce`

- `tools/process-hero-portraits.mjs` (61 lines) reads the five original JPGs.
- `src/frontend/public/assets/portraits/` replaces the same five binary WebPs.
- `tests/e2e/title-exact-portrait-pixels.smoke.spec.ts` (61 lines) pins RGBA hashes.
- `tests/e2e/title-lossless-portraits.smoke.spec.ts` (95 lines) checks requests,
  sizes, fallback, keyboard selection and accessible names.
- Handoff files include the assignment (13 lines), this pack (18 lines)
  and the index in `docs/AI_HANDOFF.md` (17 lines).

Linux, Node 24.22.3 and pnpm 10.26.1 produced both builds. Per-file gzip at
level 9 over dist/assets fell from 1,536,098 to 1,207,698 bytes. The five images
account for all 328,400 bytes saved. Budgets and runtime settings are unchanged.
Typecheck, check, depcruise and data validation passed locally. See the draft for
final checks and viewport evidence. Independent review and device testing remain
pending. No merge or deployment is included.
