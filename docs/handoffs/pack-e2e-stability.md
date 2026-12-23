# Forest Edge browser stability

[Task](../prompts/e2e-stability.md) · baseSha 516a37d10a7b34f03fe3f8ea846ca90ce6f13ca0
Incident SHA fe2cef0374533607a4a96e044ef020f957946846. The affected spec and Forest Edge feature match baseSha.

[Windows attempt 1](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51309125809/job/158505165799) failed in prepareForest before input. The Expedition map assertion timed out after the loopback modulepreload-polyfill script reported ERR_CONNECTION_FAILED. [Attempt 2](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51309125809/job/158511070221) passed Windows. The TCP failure's underlying cause remains unknown.
The main spec contained no waitForTimeout. The skunk fix in d8ea2d9 covered another spec. Windows smoke selects forest-edge.smoke. The production matrix selects the additional specs below.

Files under tests/e2e, with the common .smoke.spec.ts suffix for specs:
- forest-edge (206) checks failed script requests, map visibility and the first opaque canvas pixel before input on navigation. Keep console, save, controls, image and touch assertions.
- forest-motion.ts (14) uses [Playwright clock](https://playwright.dev/docs/clock) and the 125 ms step in [ForestMap](../../src/frontend/src/features/forestEdge/view/ForestMap.tsx). Check the original pixel or hidden-paint assertion on each advance including the original window endpoint.
- forest-alderlight-glow-worm (54), forest-checkered-beetle (68), forest-edge-ghostclaw (85), forest-flintgreen-ground-beetle (56)
- forest-frostgilt-spider (57), forest-map-motion-reveal (107), forest-ridgethread-lizard (56)
- Task records under docs are prompts/e2e-stability.md (16) and handoffs/pack-e2e-stability.md (20) plus AI_HANDOFF.md (27).

Windows working tree over baseSha, Playwright 1.58.2, Chromium, production selection. Used an existing dist from the grass-sea-prototype tree at 69c07fb08b1565f30bf7c9cc67835b554756362b with identical src tree. No rebuild or smoke-mode claim.
Vite preview at 127.0.0.1:4376 via E2E_BASE_URL. playwright test --workers=1 --retries=0 restricted to all eight specs passed 13/13. Separate browser probe aborted the same local module with connectionfailed and confirmed the script failure and absent map. No retry, bypass or longer timeout.
git diff --check passed. Forest waitForTimeout count 7 to 0. Other suites retain 40 calls in 26 files, grouped by filename prefix below.
Adventure 13, Survival 6, Eternal 5, trait 4, runtime 3, blueprint 2, stateful 2, myth 2, mobile 1, snow 1, world 1. These need separate state-specific analysis.
Hosted Windows reliability, DEV smoke bundle, full gates and independent review remain pending. New checks detect a failed module and cannot repair a lost connection.
