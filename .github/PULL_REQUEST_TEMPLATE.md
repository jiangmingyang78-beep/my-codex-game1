## Goal

Describe the player or developer problem, the intended behavior, and how to reproduce the result.

## Behavior and transition impact

Identify what stays, changes or ends and the effective decision behind each difference. For work on an existing [inventory](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/main/docs/SURVIVAL_MERGE.md) area, update its row. Link evidence for affected routes, saves, recovery, replacement coverage and rollback. Apply P5 and P6. Verify retained behavior for parity, replacements against the new goal and retirements for residual dependencies. Test access or safe routing for links in use. A proposal alone cannot retire behavior or tests. Explain N/A.

## Theme declaration

For docs only, mark this section and manual playtest N/A with a reason. Use the approved version identified in [AGENTS.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/main/AGENTS.md) at the applicable baseline for player-facing changes. Explain any non-applicable items, including the C5 exemption for engineering or support features.

- Pillar served (Trace, Choice, Echo) —
- Era and the question it asks —
- Cross-era echo and player-visible evidence (include the data key when required by the effective version) —
- Player gain (knowledge, world state, resources) —
- Evaluative language (yes/no, quote any flagged text) —

### Self-review

Cite the effective version and evidence for each item. Apply the full approved clause even when the short label below omits details. A draft, including v1.2, cannot authorize its own exceptions. Mark N/A with reasons.

- [ ] C1. Check visible and hidden moral scoring, including indirect rewards.
- [ ] C2. Identify covered endings and stage goals. Show how each satisfies the applicable understanding or repair requirement.
- [ ] C3. Verify established history survives visits to the past.
- [ ] C4. Check narration and UI in context for judgment of people or choices.
- [ ] C5. Show the era, question and echo at the required scope. Cite any applicable exemption.
- [ ] C6. Check recoverability and punishment separately from individual ecological risks.
- [ ] C7. Verify roles and causes. Preserve Past combat and drops for the seven encounters. Check each future form under C7 and noncombat deer under D5b, separately from wildlife predation.
- [ ] C8. Compare restoration and decline against the approved neutral feedback rules for sound, motion and wording.
- [ ] C9. Verify observable traces of human coexistence in the future.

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

Record actual results or gaps for applicable behaviors. For a changed interaction, name and test its approved successor. These examples do not require adding an absent mechanic.

- [ ] Movement, dash, collision, and camera feel
- [ ] Attack timing, enemy tells, hit feedback, and riposte window
- [ ] Gather, craft, night transition, and save/reload
- [ ] Visual and input behavior on the affected device or viewport
