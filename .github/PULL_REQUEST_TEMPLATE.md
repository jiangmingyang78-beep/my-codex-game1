## Goal

Describe the player or developer problem, the intended behavior, and how to reproduce the result.

## Theme declaration

Use the [Theme Constitution](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/main/docs/THEME_CONSTITUTION.md) for player-facing changes. Explain any non-applicable items, including the C5 exemption for engineering or support features.

- Pillar served (Trace, Choice, Echo) —
- Era and the question it asks —
- Cross-era echo (data key and observable effect) —
- Player gain (knowledge, world state, resources) —
- Evaluative language (yes/no, quote any flagged text) —

### Self-review

- [ ] C1. No visible or hidden moral score.
- [ ] C2. Main endings and stage goals require understanding or repair beyond combat.
- [ ] C3. Visits to the past preserve established history.
- [ ] C4. Narration and UI describe observations without judging people or choices.
- [ ] C5. New content identifies an era, its question, and a cross-era echo.
- [ ] C6. Future ecological decline is understandable and reversible, without punishment.
- [ ] C7. Animals have ecological causes and roles. Future forms cannot harm animals.
- [ ] C8. Recovery and decline use the same neutral feedback.
- [ ] C9. The future retains observable traces of human coexistence with nature.

## Test target

Fill in manually. Record the commit actually checked out by the test job.

- headSha —
- baseSha —
- testedSha —
- Run URL —

## Layers affected

- [ ] Core or systems rules
- [ ] Data or schemas
- [ ] Rendering, VFX, or UI
- [ ] Build, tooling, or documentation

## Local checks

- [ ] `pnpm typecheck` and `pnpm check`
- [ ] `pnpm depcruise:budget` and `pnpm knip`
- [ ] `pnpm test`
- [ ] `pnpm build` and `pnpm check:production`
- [ ] `pnpm test:smoke`
- [ ] Wrote `docs/handoffs/pack-<id>.md` (at most 60 lines).
- [ ] Left `docs/HANDOFF.md` to the sole integrator at milestone close (at most 60 lines).
- [ ] Skipped `docs/AI_HANDOFF.md` for docs-only work. Otherwise appended one index line or prepared a standalone web AI package at the owner's request.

## Manual playtest

Mark applicable items and record the result or reason for skipping.

- [ ] Movement, dash, collision, and camera feel
- [ ] Attack timing, enemy tells, hit feedback, and riposte window
- [ ] Gather, craft, night transition, and save/reload
- [ ] Visual and input behavior on the affected device or viewport
