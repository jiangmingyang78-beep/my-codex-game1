# Survival 与头像 WebP 组合验收

基线 `41facbb`，分支 `refactor/architecture-v1`。本次将工作树中的 10 个 Survival 文件、13 个头像文件和两份交接文档分三次本地提交，四份 context 导出留在本地。

复现与验收：Chrome 生产版中拒绝当前世界存档写入，尝试切换世界，再恢复写入重试；核对提示按钮、跨夜天数和快捷槽反馈。打开 Adventure 角色列表，检查五张 512×512 WebP 均加载。

## 2026-12-02 · 无损肖像（当日 Batch 03 进度）

- 基线 `41facbb` + 已交付 Batch 02，未提交。5 张 Adventure 入口 512×512 角色肖像从 PNG 改为无损 WebP；全部 5,242,880 个 RGBA 通道值逐一相等，原始 JPEG 保留，生成器仍用同一裁切和缩放。登录/存档/VFX/英雄 ID 不变。
- 标题画面使用原 HeroPortrait 组件、角色 ID 和降级图标；浏览器实测五张肖像均以 `image/webp` 加载，尺寸一致。
- Windows 隔离完整门禁和生产包体通过，单测 402/402。总 gzip 2,148,337 → 1,899,529 B（减少 248,808 B）。包体阈值未改。不将 5 张肖像拆作 5 项；本轮已获授权将头像独立提交。
- 依据：参考 [Godot 无损纹理导入实现](https://github.com/godotengine/godot/blob/master/editor/import/resource_importer_texture.cpp)。尚未跑真机/跨浏览器。

---

# Emberwood 交接：存档保护与 Survival 界面修正

## 任务与基线

- 2026-12-02（UTC−05:00）第 2 批，累计 8/40。分支 `refactor/architecture-v1`，基线 `41facbb`（前批冰钓和 Task 7–9 已在基线上），本批不提交、不推送。
- Windows 临时快照与当前已交接源码比对后验证，再按文件哈希只合入本批范围。保持原 Phaser 版本、数据、接口、存档格式/代际和包体阈值。

## 四项改进及复现

1. **切换世界前确认存档成功。** Seed 52，仅拒绝当前存档键的写入。旧版仍切入 seed 53；新版停在当前世界，提示失败、恢复焦点并保留旧存档字节。重新允许写入后，能切换、回到 seed 52、重开并保留新位置。手动保存与回标题的原有保护不变。
2. **去掉钓鱼/夜访提示按钮每帧重复写入。** 在 seed 52 的正常白天实测 45 个连续浏览器帧，两个隐藏按钮各从 45 次 `hidden` 属性修改降到 0，过程中依旧隐藏；冰钓动作和运作顺序不变。没有把 DOM 写入数当作帧率或 CPU 提升。
3. **生存 HUD 显示易懂的当前天数。** 从误导的 “No. No 1 days” 改为 “Day 1”，用床度过夜晚后实测显示 “Day 2”；天数计算不变。
4. **背包反馈明确是快捷槽，而非地块。** 用触屏选第 5 槽、放入 Watering Can、清除；确认 “Slot 5”、物品名、“Cleared slot 5.” 和快捷栏实际空槽，装备规则不变。

## 文件与验证

- `inputWorldDialogs.js` 118 行、`survivalEntryModeChange.js` 172 行；失败不执行模式加载，初次打开不额外写档。
- `iceFishingActivity.js` 235 行、`nightVisitors.js` 160 行；相同状态不再重复赋值 `hidden`。
- `survivalStatusHud.js` 82 行、`campPackUi.js` 168 行；只调整相应英文文案。
- E2E 新增 `survival-world-save-failure.smoke.spec.ts`（80 行）和 `survival-context-prompts.smoke.spec.ts`（37 行），并补充 `survival-sleep-and-hearth.smoke.spec.ts`（95 行）和 `optimization-quickbar.smoke.spec.ts`（149 行）。
- Chrome 真实入口：新验收 4/4，邻近用例 5/5；按钮按需更新版本另过冰钓 4/4。旧版四项可分别复现。
- Windows 隔离副本的 fix/typecheck/check/depcruise/validate:data/check:hygiene/test/build/check:production/check:bundle 全通过，402/402 单测；总 gzip 2,148,337 B，最大 JS 315,223 B，预算仅剩 15 B。
- 开源参考：[Mindustry SaveIO](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/io/SaveIO.java) 的存档失败上报和备份处理；[Luanti 操作表](https://github.com/luanti-org/luanti/blob/master/README.md#controls) 把编号对应的操作作为物品选择，而非地图地块。

## 剩余风险

未跑真机、跨浏览器或完整长时局。新版本存档保护通过定向拒写验证，尚未覆盖所有浏览器禁用存储方式。包体只余 15 B；后续优先测量并减少体积，不调高阈值。

---

# 2026-12-02 · 冰钓反馈与触屏操作（当日 Batch 01）

## 任务、基线与验收范围

- 2026-12-02（UTC−05:00）第 1 批，今日累计 4/40。Windows 本地分支 `refactor/architecture-v1`，验证基线 `4c2d68c`。
- 本批交付时未提交或推送；之后由独立工作轮提交为 41facbb。未修改 CI。另一个工作轮随后修改了 Adventure 桥接代码；为避开并发写入，完整门禁在仅叠加本批三份文件的 Windows 隔离副本运行。保留 Task 9 交接，补记本批；Task 9 随后独立验证 Survival 33/33（含冰钓 4 项）。
- 用游戏首页进入 Survival，在 Chrome 的临时浏览器配置创建种子 52 世界并保持玩家出生位置；仅在临时存档旁放置一个确定的冰钓点。真实按钮、键盘和触屏动作，不改真实存档。

## 四项已验收改进

1. 抛竿后提前收线，提示等待浮标下沉；等待状态、道具数量和现有计时规则不变。
2. 鱼脱钩时提示线仍在水里，无须再抛。错过第一口不加道具，等到下一口并成功收线，存档恰好多一件鱼获，重新进入仍是同一数量。
3. 走出钓鱼范围时解释收竿原因，不再显示旧的抛竿提示。桌面保留 E 键，按钮标记了对应键盘快捷键。
4. 触屏显示直接可点的 Cast line / Reel in!，按钮在粗指针设备至少 44×44 CSS px；390×844 模拟触屏实测可抛竿并收线。

## 文件与验证

- `src/frontend/src/survival/iceFishingActivity.js`：228 → 235 行（Biome 后，严格 <240）；状态机、奖励权重、保存结构和对外接口未改，继续用既有咬钩与收线特效。
- `src/frontend/src/survival/survival.css`：仅为钓鱼按钮新增 6 行触屏样式。
- `tests/e2e/survival-fishing-feedback.smoke.spec.ts`：新增 107 行，断言版本 8 存档中的正式道具 ID。
- Chrome：旧构建复现全部 4 项，修改后新用例 4/4、相邻营地回归 8/8；未跑全量浏览器矩阵、物理手机或屏幕阅读器。
- Windows 隔离副本：`pnpm.cmd fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`check:production` 全部退出 0；单测 394/394。格式化前后 3 个验证文件的 SHA-256 一致。
- 开源参考：[PaperMC 钓鱼状态](https://github.com/PaperMC/Paper/blob/main/paper-api/src/main/java/org/bukkit/event/player/PlayerFishEvent.java)区分咬钩、脱钩和收获；[Cataclysm-DDA 活动生命周期](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/PLAYER_ACTIVITY.md)区分进行与结束；触屏目标参考 [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)。

## 下一步

- 下一批优先复现 Survival 写入被拒后的保存反馈和离开流程，先验证现状再决定是否修改。

---

# Task 9 — Merge Survival entry type guardrails

## Baseline, working tree, reproduction and acceptance

- Request: merge the eight source files in `Emberwood-Task9-Complete.zip`, resolve TS5097, run the project gates and Survival smoke tests, and update the handoff locally.
- Baseline: `4c2d68c07166ea5a1e75d14951d073b2cbc0e3bc`, branch `refactor/architecture-v1`, 2026-12-02. Task 7 bridge and tests, Task 8 art data and renderers, and fishing JS, CSS and tests were already uncommitted, alongside the Playwright config, four context exports and three handoff/review docs.
- Reproduction: compare the eight ZIP members under `src/frontend/src/survival/` with the working tree. Under the existing strict compiler options, the original archive reports TS5097 at the `survivalRockArt.ts` import in `main.js`. The repository already has `survivalEntryLifecycle.js`, so the archive notes' TS2307 does not reproduce.
- Acceptance: the seven annotated entry files and one declaration are present, the import resolves under TypeScript and Vite, existing source/test/config/context files match their intake hashes, project gates pass, and the production Survival flow is exercised.
- Publication: Task 7, Task 8, Task 9 and Fishing ship as four separate commits on the current branch. The handoff and architecture notes accompany Task 9. PR #5 records the final pushed SHA and its CI results. The four Repomix context exports are local review inputs.

## Implementation

- Added `survivalRunContext.d.ts`. It models the shared `run` object with typed state and selected factory return members grouped by world, combat and farming, rendering and HUD, and session bindings.
- Enabled `@ts-check` for `main.js` and `survivalEntry{State,World,Combat,Farming,Renderer,Launch}.js`. JSDoc annotates shared state, callbacks, and initialization assumptions. `checkJs` stays off globally.
- Removed the explicit `.ts` suffix from the one affected import. All other contents of the eight source files match the ZIP. The existing lifecycle module, runtime wiring order, save format/generation, dependency versions and VFX contracts were preserved.
- The declaration is 491 content lines. Before extending it, split the domain types into separate declarations and keep the existing `SurvivalRunContext` import as the composition point. The hygiene script excludes declarations.
- The bootstrap assertion types an initially empty object, so compilation cannot verify the installation order. For example, `newRun()` sets `defeated` to zero before the combat callback increments it, and the `version`, `game` and `map` elements are provided by the Survival HTML page.

## Reproduction commands

Run from repository root. On this Windows host the SWC native cache loads under the normal user, while the restricted account fails closed. Use an installed Chrome executable for local Chromium tests.

```powershell
pnpm typecheck
pnpm fix
pnpm check
pnpm depcruise
pnpm validate:data
pnpm check:hygiene
pnpm test
pnpm build
pnpm knip
pnpm depcruise:budget origin/main
pnpm check:bundle origin/main
pnpm check:production
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
pnpm test:smoke
pnpm exec playwright test 'survival.*\.smoke\.spec\.ts'
pnpm exec playwright test 'game.smoke.spec.ts' 'batch89-weather.smoke.spec.ts' --grep 'Survival'
pnpm test:smoke:mobile
$env:E2E_TARGET = 'stability'
pnpm exec playwright test 'runtime-recovery.smoke.spec.ts'
Remove-Item Env:E2E_TARGET
```

## Relevant source excerpts and minimal diff

```diff
+// @ts-check
-import { loadQuarryVeins } from "../game/textures/survivalRockArt.ts";
+import { loadQuarryVeins } from "../game/textures/survivalRockArt";
 ...
-const run = {};
+const run =
+  /** @type {import("./survivalRunContext").SurvivalRunContext} */ ({});
```

Each of the six entry functions accepts `SurvivalRunContext` through JSDoc. The declaration reuses existing factory return types and is the only new source file.

## Tests performed and results

- Source parity checked against all eight ZIP members with only the import suffix adaptation. All 22 existing file hashes match intake. The seven JS runtime syntax trees match `HEAD` after normalizing the import suffix. A read-only review probe also confirmed that a misspelled `run.defeated` raises TS2551.
- All eight ordered commands through `pnpm build` passed with native SWC. Biome checked 489 files without edits. Unit tests passed 402/402. The dependency graph has 517 modules, 1,872 dependencies and zero violations. The data gate checked 20 game tables, the Survival override and 21 auxiliary JSONs. Hygiene checked 453 files with 22 existing oversized files, zero escape hatches and 14 existing empty catches.
- Knip passed with one existing redundant-entry hint. Both ratchets passed against the local `origin/main` reference. Total gzip is 2,148,310 B and maximum JS is 315,223 B, with 42 B remaining in the total budget. Both production entries exist and test hooks are absent.
- Chrome's regular smoke suite passed 2/2, including the Task 7 bridge lifecycle case. The production Survival world creation, crash diagnostic snapshot and blizzard enemy telegraph tests passed 3/3. The mobile touch startup and 4× CPU smoke passed 1/1 for Adventure and Survival in the same case.
- All 33 dedicated Survival production smoke cases passed, including farming, crafting, night transitions, death and save recovery, provisions, and the four fishing cases. The combined runtime recovery test also passed 1/1, including Survival Canvas frame and audio suspension and resumption after synthetic page transition events.

## Still to verify

- Remote CI, a full production or visual suite, Firefox/WebKit, real devices and a manual full playthrough were outside this local verification. The mobile test used a simulated viewport with software rendering. The small gzip headroom still needs checking on the CI build with its own metadata.
- The type declaration does not establish initialization order. Verify those ownership assumptions before expanding the coverage. Logs and intake checksums are in `.cache/task9-merge/`. For the broader manual checklist see `docs/MVP_CHECKLIST.md`.

## 当前组合工作树的最终验证

关键改动：世界选择器仅在 `writeSave(true)` 成功后调用 `changeMode`。HeroPortrait 加载 `assets/portraits/${hero.id}.webp`，生成器使用无损 WebP。

完整顺序门禁和 Knip、相对 origin/main 的依赖与包体预算、生产双入口检查通过。单测 402/402，依赖 0 错误、0 警告，gzip 总计 1,899,515 B，最大 JS 315,223 B。Chrome 常规 2/2、移动端 1/1、生产专项 39/39（36 项 Survival 命名用例、2 项快捷栏、1 项头像）。专项复现：`pnpm exec playwright test "survival.*\.smoke\.spec\.ts" optimization-quickbar.smoke.spec.ts title-lossless-portraits.smoke.spec.ts`。日志在 `.cache/combined-survival-webp/`。真机和跨浏览器尚未验证。
