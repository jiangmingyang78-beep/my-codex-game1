# v1.2 validation · [Task](../prompts/charter-content-validation.md)

- baseSha `ec8f618a2de5d8cce2ac8ab6fefadfb6e5ccefd0` (#165). Integrate after #165 against its verified tree. Isolated lead branch work/charter-content-validation. Independent reviewer pending at preparation.
- Build policy and nested metadata only. Preserve existing records, story checks, deer protection, causal evidence, concrete shipping form checks and unrelated tests. Match [C2, C5, C7 and C9](../THEME_CONSTITUTION.md) and [D5b](../OWNER_DECISIONS.md#task-09).
- Windows Node 22.23.5. Ran node tests/run-unit-tests.mjs tests/charterScope.test.js tests/contentPolicy.test.js including nested content. 27 passed. Full integration checks, GitHub runs, independent findings and final SHA in PR/delivery. No device or gameplay changes.
- Review actual story scope and the referenced experience in content PRs. Structural checks cannot determine narrative intent. No changes to release permissions or thresholds.

| Path | Lines |
| --- | --- |
| scripts/lib/content-policy.mjs | 297 |
| scripts/lib/nested-content.mjs | 274 |
| tests/contentPolicy.test.js | 252 |
| tests/charterScope.test.js | 65 |
| docs/AI_HANDOFF.md | 42 |
| docs/prompts/charter-content-validation.md | 7 |
| docs/handoffs/pack-charter-content-validation.md | 16 |
