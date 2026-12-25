## Goal

Describe the player or developer problem, the intended behavior, and how to reproduce the result.

## Behavior and transition impact

For affected areas, describe the outcome, what stays the same, intentional differences and the effective decision behind them. Update the relevant [inventory](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/main/docs/SURVIVAL_MERGE.md) rows and link evidence for routes, saves, recovery, replacement coverage and rollback. Include old URL redirect tests for entry changes. Explain N/A. A new proposal alone cannot retire behavior or tests.

## Theme declaration

For docs only, mark this section and manual playtest N/A with a reason. Use the approved version identified in [AGENTS.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/main/AGENTS.md) at the applicable baseline for player-facing changes. Explain any non-applicable items, including the C5 exemption for engineering or support features.

- Pillar served (Trace, Choice, Echo) —
- Era and the question it asks —
- Cross-era echo (data key and observable effect) —
- Player gain (knowledge, world state, resources) —
- Evaluative language (yes/no, quote any flagged text) —

### Self-review

Apply the effective clauses. For each affected item cite the behavior and evidence. If the checklist reflects an older version, record the difference and review against the approved text. Check proposed governance changes under the prior rules.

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

Give each distinct full SHA once. Refer to its field name when shared. Split differing targets and mark unknowns.

- headSha —
- baseSha —
- testedSha — cite checkout log or artifact source
- Run URL —
- Attempt, environment, scope and uncommitted changes —

## Layers affected

- [ ] Core or systems rules
- [ ] Data or schemas
- [ ] Rendering, VFX, or UI
- [ ] Build, tooling, or documentation

## Verification

Use [AGENTS.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/main/AGENTS.md) at the applicable revision. Group matching checks by target and outcome. Link the job, command or inspection. Explain skips and gaps.

| Scope | Check | Source and target | Result and evidence |
| --- | --- | --- | --- |
| Docs or prompts | Paths, links, commands, diff, template, machine fields | | |
| Code | typecheck, check, depcruise, validate:data, check:hygiene, test, build | | |
| Applicable gates | depcruise:budget, knip, golden tapes, Windows simulation, production and bundle checks | | |
| Browser | Desktop and mobile smoke, test:gate, production shards, visual, development and targeted regressions | | |

- Pack handoff link and index status under the [protocol](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/main/docs/HANDOFF_PROTOCOL.md) —
- Independent reviewer, reviewed SHA and gaps —
- Merge, deployment, device results and owner acceptance (separate evidence) —

## Manual playtest

Record actual results or gaps.

- [ ] Movement, dash, collision, and camera feel
- [ ] Attack timing, enemy tells, hit feedback, and riposte window
- [ ] Gather, craft, night transition, and save/reload
- [ ] Visual and input behavior on the affected device or viewport
