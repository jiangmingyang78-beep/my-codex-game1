# Tool & Changed Files

Codex · 处理 Pages 发布验证中出现的触控遮挡、窑炉重开竞争、火堆回暖超时和动画帧采样，基线 `6a918ee`。

- `src/frontend/src/game/ui/touchControls.css` 87 行。
- `tests/e2e/adventure-boot-availability.smoke.spec.ts` 33 行。
- `tests/e2e/adventure-siltcurl-scud.smoke.spec.ts` 137 行。
- `tests/e2e/survival-pressure.smoke.spec.ts` 53 行。
- `tests/e2e/survival-kiln-deposit.smoke.spec.ts` 170 行。
- `.github/workflows/opt-stack-gate.yml`、`scripts/export-bench-json.mjs` 更新性能门禁的取样方式。
- `knip.json` 登记性能采集脚本的 CI 入口。
- `tests/e2e/adventure-import-focus.smoke.spec.ts` 120 行，导入前释放首个渲染页面，验证导入预览与焦点。
- `tests/e2e/survival-campfire-fuel-time.smoke.spec.ts` 98 行，载入营火测量场景前暂停时钟。
- `tests/e2e/opt-stack-snapshots.spec.ts-snapshots/` 更新两张 Ember Contracts Linux 基准图。
- `src/frontend/src/systems/world/flowField.ts` 289 行（达到 240 行警戒线），复用相同目标和相同通行成本的完整路径。
- `tests/flowRevisit.test.ts` 37 行，覆盖重复目标、成本突变、增量修复和缓存淘汰。
- `tests/e2e/adventure-ambercrest-waxwing.smoke.spec.ts` 182 行，按场景帧观察可见啄食动作。
- `src/frontend/src/systems/world/worldContext.ts` 256 行（达到 240 行警戒线），按格坐标复用视野。
- `tests/worldSightCache.test.ts` 48 行，覆盖遮挡版本、冲突和淘汰。
- `tests/e2e/survival-fishing-craft-block.smoke.spec.ts` 63 行，在载入世界前暂停时钟，按帧等待钓鱼操作就绪。
- `tests/flowFrontier.test.ts` 55 行，验证移动目标、按需寻路和通行成本变化。
- `game/input/InputController.ts` 131 行、`game/scenes/GameScene.ts` 265 行（达到 240 行警戒线），记录帧间短按并在切屏时清空。
- `tests/e2e/ink-feature-input.spec.ts` 179 行，新增短按、长按和重置的回归测试。
- `tests/e2e/survival-tengu-gust-receipt.smoke.spec.ts` 56 行，等阵风成功提示后再读取存档。
- `docs/HANDOFF.md` 55 行。

# Verified Items

- Windows Chrome 复现窑炉领取产物后重开失败。等待关闭事件恢复焦点后，窑炉与鞋子相关两份测试各运行两轮，共 12 项通过。
- 已构建生产版，三入口和测试钩子检查通过。
- 火堆测试等真实帧推进后核验温度、湿度、理智和暖石充能。
- 小动物测试从渲染更新事件记录展开、卷曲和位移，再复验减弱动态。
- 门禁修复通过静态检查、982 项单测、3 项黄金回放和生产构建。相同运行时代码的本地配对比值为 1.034，模拟 10% 回退的夹具产出 1.10。
- 逐字节核对主干与 #31 的两张实测图，390 和 720 宽度均一致。保留原比对规则。
- 本地对照原始算法检查 3,279,600 个格子的移动方向和可达性，并逐轮验证距离数组一致。
- 隔离对照 24,000 次视野查询与旧版一致，遮挡变更后重算。Windows 性能仍需使用原预算复验。
- #31 保留原优先队列，按需展开寻路。2,225,589 次查询结果一致，Node 24 原场景前后各 6 轮摘要均为 f363ff99，P95 中位数由 0.3271 降至 0.2567 ms。
- 使用 Phaser 3.90 的 Key 与 JustDown 隔离复现空格帧间短按丢失。修复后 10,000 次短按各消费一次，长按、释放、焦点阻断和重置通过。
- 从第 951 项的失败记录确认右键前后读到同一存档。用该存档和真实阵风逻辑隔离模拟延迟写入，旧测试复现，新测试 100 次通过，7 种错误均被拦截。

# Unverified & Known Risks

- Windows 端必须通过原有 0.472880 ms 上限。每个 32×32 流场按需最多增加 640 KiB 数组缓冲区。
- 修补后的导入焦点、营火计时、完整 E2E、截图与 Pages 发布均由 GitHub 复验。

# Locked Interfaces & Constraints

- 触屏设备的短屏横向布局给装备栏预留位置，保留鞋子、方向键和冲刺的原行为。
- 窑炉测试等背包关闭事件把焦点交回游戏。玩法、出料和存档保持原接口。
- 性能门禁对同一 runner 的九组成对取样执行 5% 上限，`gh-pages` 仅记录通过检查的主干指标。

# Next Turn Tasks

1. 核对全量 E2E 和发布作业，确认在线部署提交。
2. Pages 发布成功后，在最新 `main` 上依次复验 #25 至 #28。
