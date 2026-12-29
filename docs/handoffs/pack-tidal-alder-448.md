# Tidal Alder 448

[Task](../prompts/tidal-alder-448.md) · baseSha 320fa86763d4abb221af90c90efa4340997d69fe

Lead on work/tidal-alder-448. Scope is Tidal, its regressions and handoff. Preserve legacy keys, graphics fallback and current gates. Independent code and Prompt R reviewers pending. No manual deployment.
Open forest-edge.html?size=448&seed=6047&density=55&lab=worker. Watch wildlife, pause and save, then remove lab to reopen the square world. Remove density to return to the regular 448×324 valley.
Windows Node 22.23.5, pnpm 10.26.1 precommit checks passed: build, check:production, check:bundle, typecheck, check, depcruise, depcruise:budget against baseSha, validate:data, check:hygiene, check:tapes, knip and test (1565). Vite resolution on the long path failed. Knip and units used a short staged checkout with Git Bash and jq.
node tests/tidal-check.mjs passed. Post-fix 200-step snapshots matched the four original worlds at baseSha and the square experiment. A previous divergence at step 81 required preserving legacy zone update order.
Local Chrome production smoke passed 16 tests across forest-edge, survival-title-destination and world-transitions. Desktop and mobile Playwright gate passed 6. Making two helpers private left the production Tidal chunk hash unchanged. CI, independent review and merge status belong in the PR.
Experiment only: 80-second tracking CPU fell 2.3% but short trials varied. Mean renderer save peak fell 8.2%, main-thread preparation increased and a 107.58 ms draw gap remained. No integrated performance claim. Source package SHA-256 DBF6D469AF16BEE1558BD312923560A65FA98ADE70B2D805310AAC63E29E95E4.

Added and removed lines before the task, pack and docs/AI_HANDOFF.md index entry
```
4	3	src/frontend/tidal/checkpoints.js
42	0	src/frontend/tidal/engine/balance.js
23	0	src/frontend/tidal/engine/compact.js
8	0	src/frontend/tidal/engine/continuity.js
28	3	src/frontend/tidal/engine/cpu.js
16	0	src/frontend/tidal/engine/display.worker.js
71	0	src/frontend/tidal/engine/founders.js
1	0	src/frontend/tidal/engine/materials.js
15	4	src/frontend/tidal/engine/meshFaces.js
29	15	src/frontend/tidal/engine/packet.js
14	10	src/frontend/tidal/engine/pages.js
2	2	src/frontend/tidal/engine/recovery.js
19	10	src/frontend/tidal/engine/residentStream.js
6	2	src/frontend/tidal/engine/rigidProjection.js
12	10	src/frontend/tidal/engine/river.js
22	6	src/frontend/tidal/engine/save.js
2	2	src/frontend/tidal/engine/screen.js
63	14	src/frontend/tidal/engine/skin.js
10	0	src/frontend/tidal/engine/src/breeding.js
5	0	src/frontend/tidal/engine/src/cycle.js
2	2	src/frontend/tidal/engine/src/habitats.js
4	3	src/frontend/tidal/engine/src/land.js
28	6	src/frontend/tidal/engine/src/life.js
29	8	src/frontend/tidal/engine/src/lineage.js
7	5	src/frontend/tidal/engine/src/population.js
18	0	src/frontend/tidal/engine/src/range.js
31	15	src/frontend/tidal/engine/src/world.js
70	26	src/frontend/tidal/engine/valley.js
85	25	src/frontend/tidal/engine/view.js
3	2	src/frontend/tidal/engine/wildlife.js
2	2	src/frontend/tidal/engine/world.js
73	25	src/frontend/tidal/index.js
11	0	src/frontend/tidal/journal.worker.js
35	0	src/frontend/tidal/writer.js
29	0	tests/e2e/forest-edge.smoke.spec.ts
23	0	tests/tidal-check.mjs
```