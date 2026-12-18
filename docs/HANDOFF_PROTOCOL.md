# Multi-Tool Handoff Protocol (Codex ↔ SureThing ↔ Antigravity)

## 1. Task pack (`docs/handoffs/pack-<id>.md`, at most 60 lines)

Write one file per pack. Record the full baseline SHA, changed files and line counts, commands and results, unverified items, locked interfaces, and reviewer. Mark a pending review explicitly.

## 2. Routine Milestone Handoff (`docs/HANDOFF.md`, overwrite ≤ 60 lines)
Leave this file unchanged on task branches. At milestone close, only the designated integrator overwrites it after verification.

1. **Tool & Changed Files**: Added/modified files and current line counts (flag files ≥ 240 lines).
2. **Verified Items**: Passing commands/CI checks and tested behaviors.
3. **Unverified & Known Risks**: Items only compile-checked and not yet playtested in-game (e.g., coordinates, collisions, feel).
4. **Locked Interfaces & Constraints**: New export signatures or `WeakMap` conventions the next turn must not break.
5. **Next Turn Tasks**: 1–2 most direct next goals.

## 3. Web AI handoff (`docs/AI_HANDOFF.md`)

Skip this file for documentation-only tasks. For other routine work, append exactly one line at the end in the form `date｜pack name｜[pack file](handoffs/pack-<id>.md)`.
Only update the body when the owner requests a standalone upload package for a web AI assistant.

- Start with: task, baseline commit, uncommitted changes, reproduction steps, acceptance criteria.
- End with: minimal diff or key source excerpts, tests performed with results, and remaining verification gaps.
