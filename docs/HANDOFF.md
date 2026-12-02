# Codex 交接 · 双端稳定性与加载第一阶段

## 1. Tool & Changed Files
- Tool: Codex。基线 bda26a77，初始工作区干净。本轮改动收录于本地 Git 提交，未改数值、核心规则、VFX API、存档或依赖版本。
- `.github/workflows/check.yml` (112L)
- `docs/AI_HANDOFF.md` (63L)
- `docs/ARCHITECTURE_REVIEW.md` (163L)
- `docs/DUAL_DEVICE_PHASE1.md` (72L)
- `docs/HANDOFF.md` (57L)
- `docs/MVP_CHECKLIST.md` (234L)
- `knip.json` (37L)
- `package.json` (42L)
- `playwright.config.ts` (86L)
- `scripts/bundle-budget.json` (4L)
- `scripts/check-bundle-budget.mjs` (62L)
- `scripts/run-mobile-smoke.mjs` (18L)
- `src/frontend/src/App.tsx` (11L)
- `src/frontend/src/game/audio/zzfx.ts` (94L)
- `src/frontend/src/game/createGame.ts` (119L)
- `src/frontend/src/game/runtime/frameDelta.ts` (4L)
- `src/frontend/src/game/runtime/pageLifecycle.ts` (108L)
- `src/frontend/src/game/runtime/phaserLifecycle.ts` (47L)
- `src/frontend/src/game/session/watchTab.ts` (14L)
- `src/frontend/src/index.css` (272L, WARNING ≥240L)
- `src/frontend/src/survival/inputBindings.js` (99L)
- `src/frontend/src/survival/inputPointer.js` (113L)
- `src/frontend/src/survival/survival.css` (1478L, WARNING ≥240L)
- `src/frontend/src/survival/survivalEntryFrame.js` (82L)
- `src/frontend/src/survival/survivalEntryLaunch.js` (131L)
- `src/frontend/src/survival/survivalEntryLifecycle.js` (23L)
- `src/frontend/vite.config.js` (71L)
- `tests/e2e/headless-hook.smoke.spec.ts` (67L)
- `tests/e2e/mobile-runtime.smoke.spec.ts` (64L)
- `tests/e2e/runtime-probe.ts` (56L)
- `tests/e2e/runtime-recovery.smoke.spec.ts` (92L)
- `tests/runtimeStability.test.ts` (81L)
- `tests/survivalBatch5a.test.js` (219L)

## 2. Verified Items
- 依次 typecheck → check → validate:data → check:hygiene → depcruise → knip → test → build → check:bundle → test:smoke → test:smoke:mobile 全过；387/387 单测。
- fix、生产无测试钩子、Pages 子路径/SHA 构建与预算、vendor 文件名/SHA256 隔离验证通过；38 条既有依赖警告，无新增。
- WebGL 真实丢失/重建、恢复后非黑屏、后台冻结/音频、重叠 BFCache 原因及 Canvas Continue：修复异步音频竞争后连续 3 次通过。
- gzip 总量 3,069,938 → 2,147,732B (-30.04%)；最大 JS 1,202,743 → 315,223B (-73.79%)。
- CPU4x/DPR3/390x844：Adventure 36.44 FPS、Survival 28.04 FPS；完整命令 20.60s。详见 DUAL_DEVICE_PHASE1.md 与 AI_HANDOFF.md。

## 3. Unverified & Known Risks
- 真机 Android/iOS 锁屏、GPU 驱逐、Safari 音频、长时内存、网络缓存头未实测；短样本 JS heap 不代表进程/GPU 内存或泄漏结论。
- CI 已接预算/移动冒烟与报告上传，远端未运行；移动命令曾 17.78s，另次 22.05s，不能保证每次 <20s。

## 4. Locked Interfaces & Constraints
- Phaser 原生 RESTORE_WEBGL 完成资源重建后才能恢复；生命周期原因全部解除才恢复；保留外部暂停与延迟音频 statechange 保护。
- Phaser safeFrameDelta 50ms；Survival 原 35ms 不变。音频 preboot 手势须交接给永久监听；dispose 清除所有生命周期与音频状态监听。
- bundle 基线只收紧，固定 KiB 上限；CI 比 Git base。新代码只在浏览器适配层，core/systems/data/VFX 接口不动。

## 5. Next Turn Tasks
- 查看首次 GitHub CI 预算与弱机指标/耗时，确认 Pages 缓存头策略。
- Android/iOS 真机切后台/锁屏恢复与长时帧率、内存测试。
