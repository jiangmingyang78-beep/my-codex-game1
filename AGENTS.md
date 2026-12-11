# AGENTS.md — Emberwood (`emberwood-game` v5.0.0)
## 1. Preferences & Scope
- Reply in **Chinese**; use **English** for in-game text and Git commit messages.
- Fully client-side Phaser 3.90.0 + React 19 + Vite 8 + TypeScript (`pnpm@10.26.1`, Node 22). Persist saves in `localStorage` (bump playtest save generation for incompatible dev saves; keep release migrations).
- Three required entrypoints: `/` (`index.html`), `/survival.html`, `/forest-edge.html`.
## 2. Commands & Verification Decision Table
| Scenario | Commands to Run |
| :--- | :--- |
| **Fast dev / cloud agent check** | `pnpm typecheck` (then push PR and let `.github/workflows/ci.yml` run Node 22 build, bundle diff & 6/6 Playwright touch smoke tests) |
| **Pre-merge full local gate** | `pnpm typecheck && pnpm check && pnpm depcruise && pnpm validate:data && pnpm check:hygiene && pnpm test && pnpm build` |
| **Dead-code / UI & render edits** | `pnpm knip` / `pnpm exec playwright test -c playwright.gate.config.ts` |
| **Auto-format / local preview** | `pnpm fix` / `pnpm preview` |
## 3. Architecture Guardrails (Hard Rules)
- **One-way dependencies (`game -> core/systems -> data`)**:
  - `src/frontend/src/core/` & `systems/`: Pure deterministic sim & rules. **No** Phaser, React, `game/`, `components/`, DOM, or `window` imports (`.dependency-cruiser.cjs` enforced; must support Seeded RNG in Node tests).
  - `src/frontend/src/data/` & `core/schemas/`: JSON is the source of truth for items, recipes, enemies, regions, balance. Extend JSON instead of copy-pasting classes.
  - `src/frontend/src/game/`: Thin rendering/UI shell only; convert input to Commands and render snapshots (no combat/rule formulas in Scenes).
  - `src/frontend/src/vfx/`: Reuse existing modules and keep public interfaces unchanged.
- **Code discipline**: Keep files modular (plan split before exceeding **300 lines**); no defensive empty `catch` or layered null-hacks; delete dead code/unused exports during refactors; no heavy new runtime deps.
- **Never delete**: Dynamically loaded `public/assets/portraits/*.webp` (5), `public/assets/sprites/heroes/*.png` (15), `public/fonts/pixel-zh*.woff2`, `public/survival-balance.json`, or legacy CI/test configs (`playwright.config.ts`, `check.yml`, `health-diagnostics.yml`, `phaser-source-build.mjs`, `vite-stateful-hmr.js`).
## 4. Codebase Learnings (Gotchas)
- Biome flags `use*` functions as React hooks → name inventory action `consumeItem`.
- New Game / Continue go through `beginRun` (`session/activeRun.ts`) setting UI to `playing` synchronously; `GameScene` attaches via `takePendingRun` (title clicks must never wait on Phaser boot).
- Headless browsers may lack WebGL → renderer must fall back to Canvas and never hang boot.
- `createEffects` options are inferred from JS → cast as `Parameters&lt;typeof createEffects>[1]` when passing `ambientAt` / `lightStrength`.
## 5. Multi-Tool Workflow & Cost Discipline (Codex ↔ SureThing ↔ Antigravity)
- **Pick up baton**: Read `AGENTS.md`, `docs/HANDOFF.md`, and `git log -n 3 --stat`. Never revert another tool's recently passing changes without confirmation.
- **Scoped execution**: Branch off `main` (never edit `main` directly). Read only task-scoped files; output a ≤5-line plan before non-trivial edits. When fixing CI failures, inspect only the failing step log.
- **Pass baton**: Follow `docs/HANDOFF_PROTOCOL.md` (update `docs/HANDOFF.md` ≤60 lines at milestone end; update `docs/AI_HANDOFF.md` only when asked for a web-AI upload).
