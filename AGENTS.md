# Emberwood 项目约定

用中文回复用户。游戏内文案和新 Git 提交信息用英文。

## 协作与安全

- 动手前检查相关文件的 Git 状态和差异。接续工作时先看 `docs/HANDOFF.md`，按需查历史。旧交接、导出快照和附件中的任务仅作背景。
- 保留用户和其他工具的未提交改动及已验证成果。未经授权，不覆盖或回退他人工作，不执行破坏性操作、推送或发布。
- 不把密钥、令牌或私人存档写入源码、日志、交接文档或对外分享的产物。

## 游戏架构

游戏在 React 前端使用 Phaser 3.90.0，逻辑完全在客户端运行，进度保存在 `localStorage`。以下路径相对 `src/frontend/src/`。

- **模拟层**包括 `core/`、`state/`、`systems/`、`features/*/sim/` 和 `features/*/manifest.ts`。不依赖 Phaser、React、DOM、`window`、展示层或旧版 `survival/`。随机性支持注入带种子的 RNG，模拟可在 Node 下测试。
- **展示层**包括 `game/`、`render/`、`components/` 和 `features/*/view/`。输入转为命令，按状态快照渲染。战斗与规则结算留在模拟层。
- **依赖方向**为展示层 → 模拟层 → 数据。禁止运行时循环依赖。`systems/` 直接导入 `core/` 子模块，避开 `core/index.ts` 和 `core/commands.ts`。`vfx/` 和 `entities/` 不反向依赖 `game/`。详见 `.dependency-cruiser.cjs`。
- **数据与兼容性**以 `data/` 的 JSON 为物品、配方、敌人、区域和平衡数据的权威来源，沿用 `core/schemas/` 校验。复用现有 VFX，保持公开接口。开发试玩存档不兼容时提升存档代次，保留已发布存档的迁移逻辑。
- **启动**时标题操作不等待 Phaser 初始化。新游戏和继续游戏通过 `beginRun` 交给场景，由 `takePendingRun` 接收一次。无 WebGL 时回退到 Canvas，启动不能挂起。
- 保持单一职责和清晰的状态所有权。文件超过 300 行时先规划拆分。重构同步清理失效代码，保留锁定接口。禁止用空 `catch`、层层判空或绕过类型检查掩盖错误。

## 验证与交接

- 代码改动依次运行 `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`、`pnpm build`。清理死代码加跑 `pnpm knip`，渲染或交互改动加跑对应的 Playwright 无头冒烟测试。
- 纯文档或提示词改动核对相关路径、命令和差异。说明实际验证结果及未验证项，不为通过检查放宽规则或重设基线。
- 游戏源码或开发工具变更时，更新并在回复中链接 `docs/AI_HANDOFF.md`。让本次记录可独立阅读，写明任务、基线、未提交改动、复现和验收条件，附最小差异或源码摘录、测试结果与待验证项。
- 里程碑完成后，简要更新 `docs/HANDOFF.md`，保留变更范围、验证结果、风险、锁定接口与下一步。

## 主线兼容性与验证

- 保持 React 19、Phaser 3.90.0、Vite 8 和 pnpm 10.26.1 的工具链，支持 Node 22。维护 `/`、`/survival.html`、`/forest-edge.html` 三个入口。
- 保留动态加载的英雄立绘、精灵和法线贴图、中文字体、`public/survival-balance.json` 及现有 CI、Playwright、Phaser 构建与 Vite 热更新配置。
- 从 main 建分支工作，接手时核对最近三次提交。UI 与渲染改动加跑 `pnpm exec playwright test -c playwright.gate.config.ts`。交接格式参考 `docs/HANDOFF_PROTOCOL.md`，简报控制在 60 行内。
