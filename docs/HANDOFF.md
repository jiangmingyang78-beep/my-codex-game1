# Tool & changed files

Codex · Stage C / pack 3a · branch `arch/pack-c-3a-transitions`, based on main 5cd8318 (#50). Previous CI record at `5cd8318:docs/HANDOFF.md`.
Counts below are lines. A star flags files at or above 240. Use `git diff --name-only -z 5cd8318 HEAD | xargs -0 wc -l` for the full inventory.

- `src/frontend/src/adapters/` launchIntent 62, enterWorld 12, liveWorld 43, worldMenu 136, worldText 42, worldSession 68.
- Adapters continued · pastAdapter 41, presentAdapter 37, futureAdapter 20, transitionCoordinator 270*, storage/world 289*.
- `main.tsx` 81, game/ui/GameUi 91, TitleScreen 242*, game/session/activeRun 91, runModeAdapter 148, game/scenes/GameScene 282*.
- `survival/` main 119, save 269*, survivalEntryFrame 101, survivalEntryLaunch 153, survivalEntryModeChange 201.
- `features/forestEdge/view/` ForestMap 132, cavernArt 105, entry 10, mapPainter 159, session 254*, useForestControls 107.
- `src/frontend/` phaser-source-build 120, tests/adventure-probes 111, adventure-regression 299*, spatial-stress 146.
- `tests/` launchIntent.test 50, phaserStreaming.test 87. E2E launch 12, adventure-save-fixture 73, hmr-fixture 25, ink-render-fixture 39, portable-save-fixture 135, snow-night-fixture 247*.
- Wind envelope and static mix trim · game/audio/survivalWind 178, tests/audio/feedbackRouting.test 67.
- 213 new or edited specs. Largest files · world-transitions 280*, portable-save 280*, survival-fishing-feedback 250*, crafting-filters 243*.
- `docs/E2E_LAUNCH_AUDIT_V2.md` 118 (reconstructed from base), `docs/handoffs/pack-c-transitions.md` 68, this file 39.

# Verified items

- Node 22.24.0, pnpm 10.26.1, Chromium. TypeScript, native, Biome, SWC, dependency checks, data, hygiene, Knip, 1,153 units, 3 tapes, build, production and bundle checks passed.
- Production entrypoints have no test hooks. Gzip total 1,521,001 B. Biggest JS 161,582 B. Unused Phaser Matter import removed from the Arcade-only build.
- Eight transition tests passed at both root and the local Pages subpath. Each pair of eras completed two round trips, including coordinate, health and inventory checks.
- Production batch 228/228 after reruns, development 16/16, smoke 8/8, touch and desktop 6/6, ink 16/16, original screenshots 2/2. See PR #51 for final results on the remaining groups.

# Unverified & known risks

- Local tests used Chromium. Check PR #51 for remote CI. No live Pages release, device testing or power-loss simulation. Autosaves require time to finish the browser lock and publication.
- No original V2 audit or translation service at this base. See the reconstructed 92-spec audit and the English-first document language dictionary.
- The existing v6 quota and fallback lock limitations still apply. Recovery offers a raw download and known good worlds. No silent legacy migration.

# Locked interfaces & constraints

- Routes are relative. Keep the homepage lightweight. Use `./?worlds` or Adventure Mode → Worlds. Preserve device progression and all three legacy entrypoints.
- Publish v6 only after a valid rendered frame. A pending ticket belongs to its transaction. Source input and lifecycle saves stay frozen during transfer.
- Each era owns its body, inventory, coordinates and renderer. Never copy an adventurer's run into the survival or forest slot.

# Next tasks

1. For stage D, use the reconstructed audit to update homepage-specific behavior tests alongside the three-button UI. Keep shared launch helpers independent.
2. Exercise long-lived storage and real mobile background/restore behavior before release.
