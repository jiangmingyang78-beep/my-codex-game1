# Emberwood Next

Rules for everything under `next/`. The owner approved this shorter rule set on 2026-12-30. It replaces the root handoff process, line limits and legacy code gates for this directory only. The root rules on authorization, secrets and other people's work still apply.

Reply to the owner in Chinese. Write code, commits, tasks and game text in English.

## The game

One world, three eras, three different games.

| Era | Play | Look | Camera | Engine |
| --- | --- | --- | --- | --- |
| Past | Endless survival combat until the hero falls, then start again with what was learned | 2D pixel art, cold blue-grey, permanent snowy night, fire is the only warm colour | Orthographic top-down, follows the hero | Phaser |
| Present | Farming, building, crafting and a small settlement, with little combat | Bright voxels | Oblique from above at about 50°, turns in 90° steps | Three.js |
| Future | Lead an animal and its kin across a living map | Natural low-poly diorama | High strategy view that zooms down to one animal | Three.js and hex-world |

[ROADMAP.md](ROADMAP.md) lists all cards. [tasks/](tasks/README.md) holds the cards that are ready to build.

## Working on a card

1. Do one card. Touch only the files it lists.
2. Read the card, `shared/contracts.ts` and the files the card names. You do not need the legacy docs unless the card links them.
3. If a contract is missing something, stop and say what is missing. Do not work around it or edit `contracts.ts`.
4. Run the card's checks and report the real output. Say which checks you did not run.
5. Do not add dependencies, weaken tests or edit the old game.

Someone other than the author, or a different model, reviews each card before merge.

## Code rules

- `*/sim/` and `shared/` hold rules. They never import Phaser, Three.js, React, `vendor/hex-world` or browser APIs. Browser code that eras share lives in `shared/platform/`.
- `*/view/` draws state and turns input into commands. It never decides outcomes.
- Eras never import each other. They communicate through the atlas and the chronicle.
- Simulations use `shared/rng.ts`, never `Math.random`, `Date` or `performance`.
- Numbers a designer would tune live in `*/data/*.json`.
- Every screen works at 844×390 with touch and at 1280×720 with a keyboard. The game view and the controls needed to play are visible together without scrolling.
- Do not hide errors with empty `catch` blocks, `any` or `@ts-ignore`.

## Saves

Keys start with `emberwood:next:`. Never read, change or clear saves from the old game. If a save cannot be read, keep the original text and tell the player. Saves may break between milestones, but a build must reject an incompatible save instead of overwriting it.

## Story rules

The [constitution](../docs/THEME_CONSTITUTION.md) and [narrative spine](../docs/NARRATIVE_SPINE.md) apply in full. The points that most often affect code are listed here.

- The Past can reveal history and leave traces. It cannot change how history ended.
- Never score or judge the player's morality, visibly or in a hidden value.
- Winning the main story needs understanding or repair, not only a kill.
- Damage to the Future can be understood and recovered from. It never kills the player outright.
- The Past keeps combat and drops for seven animals: `snow_weasel`, `frost_rat`, `ash_wolf`, `shadow_lynx`, `frost_crow`, `mill_spider`, `ice_ram`.
- Deer never fight.
- People still live in and care for the Future.

Changes to player-facing content need a Prompt R review from the [old roadmap](../docs/EMBERWOOD_ROADMAP_v2.3.md) before merge.

## Third-party code and art

- Copy source into `vendor/<name>/` at a pinned commit with its licence file. Record the source, commit, licence and local changes in `vendor/README.md`.
- Accept MIT, ISC, BSD, Apache-2.0, Zlib and CC0. Ask the owner about anything else. Do not copy from projects with GPL, AGPL or no licence.
- Record every art and audio source in `CREDITS.md`.
