# Multi-Tool Handoff Protocol (Codex ↔ SureThing ↔ Antigravity)
## 1. Routine Milestone Handoff (`docs/HANDOFF.md`, overwrite ≤ 60 lines)
Update after passing verification at the end of a milestone:
1. **Tool & Changed Files**: Added/modified files and current line counts (flag files ≥ 240 lines).
2. **Verified Items**: Passing commands/CI checks and tested behaviors.
3. **Unverified & Known Risks**: Items only compile-checked and not yet playtested in-game (e.g., coordinates, collisions, feel).
4. **Locked Interfaces & Constraints**: New export signatures or `WeakMap` conventions the next turn must not break.
5. **Next Turn Tasks**: 1–2 most direct next goals.
## 2. Web AI Upload Package (`docs/AI_HANDOFF.md`, on-demand only)
Update only when the user asks to prepare a standalone handoff for a web AI assistant:
- Start with: task, baseline commit, uncommitted changes, reproduction steps, acceptance criteria.
- End with: minimal diff or key source excerpts, tests performed with results, and remaining verification gaps.
