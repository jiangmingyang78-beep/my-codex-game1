# Survival wiring split

- baseSha 516a37d10a7b34f03fe3f8ea846ca90ce6f13ca0 on work/survival-wiring-split. [Prompt](../prompts/survival-wiring-split.md) (6 lines). Historical checks below.
- Under src/frontend/src/survival/, survivalEntryWiring.js 296 to 224, new survivalCombatWiring.js 76, inputWorldDialogs.js 296 to 209, new inputMapControls.js 90.
- Used [ES module named re-exports](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/export#re-exporting_aggregating) to preserve both import paths. Left registration, state, data, gameplay, storage and test code untouched.
- Windows, Node 22.23.5, pnpm 10.26.1, local uncommitted source over baseSha. pnpm build passed on both revisions. The Survival module script grew from 406873 to 406881 bytes, Node gzip from 164880 to 164890. check:bundle and check:production passed.
- Passed pnpm typecheck, validate:data, check:hygiene, depcruise, depcruise:budget against baseSha, knip with KNIP_DISABLE_RAW_TRANSFER=1 after allocation failure. The user SWC cache required the host account.
- pnpm check failed on unchanged Windows CRLF files. Passed on a separate LF copy of all candidate frontend sources (1260 files), and Biome passed directly on all four changed modules.
- pnpm test:dst passed 6/6. The smoke target reported tape-replay.dev.spec.ts ok for Adventure. No separate Survival tape coverage claimed.
- pnpm test:gate passed 6/6 in host Chromium, including movement, map, save and reload on desktop and emulated touch. The sandbox could not access the browser cache.
- Production Playwright, one worker, 26 ok and 3 failures across survival-{camp-entry,checkpoint-protection,map-receipts,save-recovery,seed-preview,world-preset-hint,world-save-failure}.smoke.spec.ts. Both seed-preview cases and world-save-failure line 32 recorded Phaser Link Shader failed. Seed previews timed out clicking openWorld. Host memory pressure coincided with failures. Cause unconfirmed.
- pnpm test with Git Bash passed 1551/1553. tests/ciPages.test.js replay cases 245 and 246 returned a null deployment result. The deployment script calls jq, absent on PATH. Production and smoke runners recorded case results but their final summaries were unavailable.
- Paused pending investigation. No independent review, remote CI or device acceptance. No test or threshold changes.

## Follow-up on e22e4ae8a98a78608c8bbec114ff426f39fe6586

- Integration lead appended docs/AI_HANDOFF.md (27). Original baseSha above retained. No source change in the follow-up.
- Three prior traces recorded shader link failure followed by context loss. The error dialog blocked the picker. No evidence isolated the driver cause. [WebGL context loss](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event).
- Main control reported all four seed and failed-save cases passing before server teardown stalled. Candidate with separate Vite preview, production Chromium, one worker and zero retries passed all 29 in 1.8 minutes. Entry bytes and gzip matched the prior comparison.
- Windows with Git Bash and jq on PATH, pnpm test 1557/1557. Passed typecheck, depcruise, validate:data, check:hygiene, knip, test:dst (8/8), build, check:production and check:bundle. LF copy passed frontend check (1260 files). Gate reported 6/6, final teardown unconfirmed.
- Independent review, hosted CI and device testing remain pending. No changes to saves, renderers or thresholds.
