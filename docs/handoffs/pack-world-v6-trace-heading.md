# Camp graph heading regression

[Task](../prompts/world-v6-trace-heading.md) · baseSha e22e4ae8a98a78608c8bbec114ff426f39fe6586
[Earlier failed development job](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51370884411/job/158718267145) at 516a37d10a7b34f03fe3f8ea846ca90ce6f13ca0.
At baseSha after #136, the focused case failed again. Its snapshot showed both Trace graph (h2) and Past (h3) in the dialog. The local baseline runner did not return a final summary.
Use the exact level-two [role locator](https://playwright.dev/docs/locators#strictness) for visibility and the reopened dialog click. Keep strict matching, outside dismissal, all evidence, keyboard and read-only checks.
- tests/e2e/world-v6.dev.spec.ts (298) keeps the existing test registration and discovery.
- tests/e2e/campTraceGraph.ts (76) isolates the graph fixture from the 366-line original.
- docs/prompts/world-v6-trace-heading.md (10), docs/handoffs/pack-world-v6-trace-heading.md (16). docs/AI_HANDOFF.md (27) indexes this pack.

Windows, Node 22.23.5, pnpm 10.26.1, Chromium, uncommitted changes over baseSha. E2E_TARGET=development with the same Vite server at E2E_BASE_URL=http://127.0.0.1:4179.
- pnpm exec playwright test --workers=1 --retries=0 tests/e2e/world-v6.dev.spec.ts passed 8/8 in 32.5 s. git diff --check passed.
- Earlier combined selection with tests/e2e/timeline-storage.dev.spec.ts passed 16/17, including all eight world-v6 tests. The separate check at traceFeedback.ts:75 expected two brush sounds and got one. The clicked plan showed Record #2. Audio cause unconfirmed. No change to that suite.
- No runtime, save, workflow or retry changes. No full development pass claimed.
- CI, independent review and owner acceptance pending.
- Control at unchanged baseSha with Vite in src/frontend on 127.0.0.1:4391 reproduced the same traceFeedback.ts:75 failure in timeline-storage.dev.spec.ts -g "Trace graph explores" with one worker, zero retries. Discarded an earlier control with the wrong Tailwind working directory.
