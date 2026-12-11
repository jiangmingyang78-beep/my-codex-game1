# AGENTS.md — Emberwood (`emberwood-game` v5.0.0)
## 1. Commands (Run from repo root, pnpm@10.26.1 + Node 22)
- Install: `pnpm install --frozen-lockfile` (never use npm/yarn)
- Typecheck: `pnpm typecheck` (runs both main tsconfig & `tsconfig.simulation.json`)
- Build: `pnpm build`
- Preview: `pnpm preview`
- Quality Gate E2E: `playwright.gate.config.ts` (`tests/e2e/quality-gate.spec.ts`)
- Full CI Gate: `.github/workflows/ci.yml` (Node 22 typecheck + build + Knip report + bundle diff + 6/6 Playwright/SwiftShader desktop & mobile touch smoke tests)
## 2. Three Required Entrypoints
1. `/` (`src/frontend/index.html`) — Adventure (Phaser 3.90 + React 19)
2. `/survival.html` (`src/frontend/survival.html`) — Survival runtime
3. `/forest-edge.html` (`src/frontend/forest-edge.html`) — Forest Edge mode
## 3. Architecture Map (`src/frontend/src/`)
- `core/`: Pure deterministic simulation, RNG, `commandTape.ts`, ECS/GAS, element chemistry, save/migration. **No DOM or Phaser imports.**
- `systems/`: Combat, Boss FSM, eternal/myth/omens, survival worldgen, spatial grids.
- `game/`: Phaser scenes, atmosphere, combat feel, React HUD/TouchControls, world views.
- `survival/`: Standalone Survival runtime (JS modules, gradual TS migration).
- `features/ink/`: Ink gestures, WebGL1/2 JFA SDF + Radiance Cascades shaders, procedural audio.
- `features/forestEdge/`: Forest Edge sim & React view.
- `data/`: JSON configs (balance, recipes, enemies, 80+ wildlife specs).
- `render/`, `vfx/`, `audio/`: Lighting/PostFX (`SurvivalPostFX.ts`), procedural sprites/particles, ZzFX audio.
## 4. Hard Guardrails (Never Violate)
- **Never delete dynamically loaded assets**: `public/assets/portraits/*.webp` (5), `public/assets/sprites/heroes/*.png` (15 diffuse/normal `_n`/emissive), `public/fonts/pixel-zh*.woff2`, `public/survival-balance.json`.
- **Never overwrite legacy test/CI files**: Keep `playwright.config.ts`, `check.yml`, `health-diagnostics.yml`, `phaser-source-build.mjs`, and `vite-stateful-hmr.js` intact unless explicitly asked.
- **File size**: Keep new/edited source files modular and under ~300 lines.
- **Dependencies**: Do not add heavy runtime dependencies; keep `pnpm-lock.yaml` in sync if devDeps change.
## 5. Agent Workflow & Cost Discipline
- Read only the files explicitly scoped in the task; do not scan unrelated directories.
- For non-trivial changes, output a <=5-line plan before editing.
- Make one focused PR per task. Run `pnpm typecheck` locally, then push and let GitHub Actions Quality Gate (`.github/workflows/ci.yml`) verify Node 22 build, bundle size diff, and 6/6 Playwright touch tests.
- When fixing CI failures, inspect only the failing step log instead of re-auditing the whole repo.
