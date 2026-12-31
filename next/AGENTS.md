# Emberwood Next

Rules for everything under `next/`. On 2026-12-30 the owner agreed that this directory uses [shorter rules](../docs/OWNER_DECISIONS.md#three-era-rebuild). This text takes effect when the owner merges it. It replaces the root handoff process, line limits and legacy code gates for this directory only. The root rules on authorization, secrets and other people's work still apply.

Reply to the owner in Chinese. Write code, commits, tasks and game text in English.

## The game

One world, three eras, three different games.

| Era | Play | Look | Camera | Engine |
| --- | --- | --- | --- | --- |
| Past | Endless survival combat until the hero falls, then start again with what was learned | 2D pixel art, cold blue-grey, permanent snowy night, fire is the only warm colour | Orthographic top-down, follows the hero | Phaser |
| Present | Farming, building, crafting and a small settlement, with little combat | Bright voxels | Oblique from above at about 50°, turns in 90° steps | Three.js |
| Future | Lead an animal and its kin across a living map | Natural low-poly diorama | High strategy view that zooms down to one animal | Three.js and hex-world |

[ROADMAP.md](ROADMAP.md) lists all cards. [tasks/](tasks/README.md) holds the cards that are ready to build.

## Authorization

The root [authorization rules](../docs/GOVERNANCE.md#authorization) apply unchanged. Read that section. A card says what to build and grants no permission.

Editing, creating a branch, committing, pushing, opening or updating a draft PR, marking it ready, merging, deploying, deleting, and triggering or rerunning CI are each authorized separately. Do only what the owner's prompt names. Leave anything else undone and report it.

Work from the full `baseSha` in the prompt. If there is none, ask for it.

## Working on a card

1. Do one card. Touch only the files it lists.
2. Read the card, `shared/contracts.ts` and the files the card names. Apart from those and the story files below, you do not need the old game's documents unless the card links them.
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

Keys start with `emberwood:next:`. Never change or clear the old game's saves. Only card 5.1 may read them, to offer a download. Never delete or overwrite a save that cannot be read. Keep the original text and tell the player. A build must reject an incompatible save.

The [development saves decision](../docs/OWNER_DECISIONS.md#development-builds-and-saves) requires no compatibility between builds. The chronicle follows the [owner's retention decision](../docs/OWNER_DECISIONS.md#three-era-rebuild): before M4 it is not retained and may break between milestones, so do not add migrations or promise compatibility; from M4 onward it is retained, with the format frozen or migrated and incompatible saves rejected, never overwritten.

## Story rules

Before any card that adds or changes something a player sees or hears, read the whole [constitution](../docs/THEME_CONSTITUTION.md) and [narrative spine](../docs/NARRATIVE_SPINE.md). Every clause applies. This file does not summarize them.

The PR for such a card states what constitution §9 asks for, including the C1–C9 self-check. It needs a Prompt R review from the [old roadmap](../docs/EMBERWOOD_ROADMAP_v2.3.md) before merge.

Two owner rulings often affect code.

- The Past keeps combat and drops for seven animals: `snow_weasel`, `frost_rat`, `ash_wolf`, `shadow_lynx`, `frost_crow`, `mill_spider`, `ice_ram`.
- Deer never fight.

## Third-party code and art

- Copy source into `vendor/<name>/` at a pinned commit with its licence file. Record the source, commit, licence and local changes in `vendor/README.md`.
- Accept MIT, ISC, BSD, Apache-2.0, Zlib and CC0. Ask the owner about anything else. Do not copy from projects with GPL, AGPL or no licence.
- Record every art and audio source in `CREDITS.md`.
