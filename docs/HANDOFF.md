# Tool & Changed Files

Codex · 修复 Pages 的 Survival Chromium 分片 10/12 和 11/12，基线 `a1fe91e`。

Codex · 修补 Tailwind/PostCSS 的选择器解析器，基线 `665b9c5`。

- `pnpm-workspace.yaml` 24 行，`pnpm-lock.yaml` 2954 行（达到 240 行警戒线）。
- `src/frontend/src/survival/save.js` 247 行（达到 240 行警戒线）。
- `tests/e2e/survival-frontier.smoke.spec.ts` 121 行。
- `tests/e2e/survival-pressure.smoke.spec.ts` 52 行。
- `tests/e2e/survival-season-events.smoke.spec.ts` 151 行。
- `tests/e2e/survival-sleep-and-hearth.smoke.spec.ts` 213 行。
- `.github/workflows/opt-stack-gate.yml`、`scripts/export-bench-json.mjs` 更新性能门禁的取样方式。
- `knip.json` 登记性能采集脚本的 CI 入口。
- `src/frontend/src/systems/world/flowField.ts` 210 行，修复 #25 无头模拟 P95 门禁失败。
- `docs/HANDOFF.md` 54 行。
- #25 · `loot.ts` 272 行、`weatherSystem.ts` 299 行（均达到 240 行警戒线），`tests/weatherTransition.test.ts` 22 行。
- #26 · `nightVisitorArt.ts` 71 行、`tests/nightVisitorPixels.test.ts` 26 行。
- #27 · `store.ts` 221 行、`FeedbackSettings.tsx` 108 行、`tests/toastSnapshot.test.ts` 27 行。
- #28 · `inputKeyboard.js` 157 行、`heldKeys.js` 29 行、`tests/survivalHeldKeys.test.ts` 37 行。

# Verified Items

- 隔离副本复现 Frontier 旧存档和三项音高断言失败。修复后定向 Frontier、火堆恢复和天气音效已通过。
- 类型、格式、依赖、数据、卫生、982 项单测、生产构建及生产三入口检查通过。
- 依赖补丁通过冻结安装与依赖审计，报告 0 条已知漏洞。全部静态检查、982 项单测、黄金回放、生产构建和 6 项 Chromium 三入口冒烟通过。
- 门禁修复通过静态检查、982 项单测、3 项黄金回放和生产构建。相同运行时代码的本地配对比值为 1.034，模拟 10% 回退的夹具产出 1.10。
- #25 寻路修补通过静态校验、982 项单测、3 项黄金回放、生产构建与三入口检查。增量寻路的 162480 次方向对比均一致，两个模拟场景的状态摘要一致。
- 隔离测试验证原地编辑刷怪表后按首个匹配项结算。相同种子下对照 50,000 次天气更新，事件和状态一致。
- 三种夜访客的双向、两种高度共 12 组绘制指令与重构前一致。
- 隔离验证提示快照和延迟关闭，连续 10,000 条提示最多保留 4 个定时器。
- 隔离验证多指、键盘、取消、失焦和共享按键集外部重置。

# Unverified & Known Risks

- 本轮按层进行隔离验证，完整 CI 仍需通过。#31 发布后再以新主干逐层复验。
- 完整 Chromium 分片、Adventure 开发回归和 Pages 发布由 GitHub 工作流分别确认。
- 依赖补丁的 PR 检查与合入后的 Dependabot 状态由 GitHub 确认。
- GitHub 的门禁验收需实际运行基线构建和配对比较。
- 本地模拟耗时随 CPU 调度波动，由 GitHub 门禁验证修补后的 5% 性能预算。

# Locked Interfaces & Constraints

- 世界选择器复用加载器识别可加载的旧存档，保留已发布世界迁移、存档格式、音色和玩法。
- 模拟时间仅由测试控制，音频测试验证各声部的起始音高。沿用现有 CI。
- 三条 CSS 构建依赖路径统一锁定到 `postcss-selector-parser@6.1.6`。
- 性能门禁对同一 runner 的九组成对取样执行 5% 上限，`gh-pages` 仅记录通过检查的主干指标。
- 寻路堆以距离数组为优先级，保持增量更新、邻居访问和等优先级处理顺序。

# Next Turn Tasks

1. 全部检查通过后合并，并核对 Pages 发布的提交。
2. 依赖补丁合入后核对 Dependabot #10 和 #20。
3. #25 全部门禁通过后，依栈顺序复验后续层。
