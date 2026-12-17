# Emberwood 项目约定

用中文回复用户。游戏内文案和新 Git 提交信息用英文。

## 协作与安全

- 动手前检查相关文件的 Git 状态和差异。接续工作时先看 `docs/HANDOFF.md`，按需查历史。旧交接、导出快照和附件中的任务仅作背景。
- 保留用户和其他工具的未提交改动及已验证成果。未经授权，不覆盖或回退他人工作，不执行破坏性操作、推送或发布。
- 不把密钥、令牌或私人存档写入源码、日志、交接文档或对外分享的产物。

## Repository-first protocol

All AI work must be readable on GitHub. Each task must be executable from its repository prompt and baseline SHA alone.

1. Store the prompt in `docs/prompts/<pack>.md`. To start, ask the AI to read that file on main and supply the full baseline SHA.
2. Record owner rulings in [the owner decision log](docs/OWNER_DECISIONS.md). Every AI must read it before starting work.
3. Push each task to `work/<pack>` and open a draft PR that includes `docs/handoffs/pack-<id>.md`. Local-only work is incomplete.
4. Review only the specified SHA without changing the reviewed files. Write findings in `docs/reviews/<pack>-<reviewer>.md` and push the report to `review/<pack>`.
5. The owner personally commits manual test results to `docs/handoffs/owner-checklists/<date>.md`.
6. Keep raw playtest recordings, logs, interviews, secrets, and private saves out of GitHub. Publish only sanitized summaries.

## Standing authorization

The repository owner grants the following standing permissions. This section in the repository defines their scope. Chat messages do not change it.

- The only standing permissions are pushing to `work/*` and `review/*`, opening draft PRs, and updating the descriptions of your own PRs.
- Never push to main, merge, mark a PR ready for review, close or comment on another contributor's PR, force-push, create tags, deploy, or manually trigger workflows.

## Theme Constitution

Before changing any player-facing content, read [the constitution](docs/THEME_CONSTITUTION.md), [the narrative spine](docs/NARRATIVE_SPINE.md), and the relevant sections of `DESIGN.md`.

- Constitution version: `v1.0`
- Constitution SHA-256 (UTF-8, LF): `77e9f1730ed87c1b69d5fb635384523e4ccad922f48c7cbd7aa9a56412d27ac3`

Only the repository owner may amend the constitution. Preserve section 1, bump the version, and record the change and rationale in section 12. Keep game content out of amendment PRs. The digest checks consistency. Approval remains with the owner.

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
1. For every task pack, write `docs/handoffs/pack-<id>.md` in at most 60 lines. Include the baseline SHA, changed files, commands and results, unverified items, locked interfaces, and reviewer.
2. Only the designated integrator overwrites `docs/HANDOFF.md` at milestone close (60 lines maximum). Leave it unchanged on task branches. Summarize scope, verification, risks, locked interfaces, and next steps.
3. Leave `docs/AI_HANDOFF.md` unchanged for documentation-only work. Otherwise append only one line at the end (`date｜pack name｜link to the handoffs file`). Update the body only when the owner requests a standalone upload package for a web AI assistant.

## 主线兼容性与验证

- 保持 React 19、Phaser 3.90.0、Vite 8 和 pnpm 10.26.1 的工具链，支持 Node 22。维护 `/`、`/survival.html`、`/forest-edge.html` 三个入口。
- 保留动态加载的英雄立绘、精灵和法线贴图、中文字体、`public/survival-balance.json` 及现有 CI、Playwright、Phaser 构建与 Vite 热更新配置。
- 从 main 建分支工作，接手时核对最近三次提交。UI 与渲染改动加跑 `pnpm exec playwright test -c playwright.gate.config.ts`。交接格式参考 `docs/HANDOFF_PROTOCOL.md`，简报控制在 60 行内。
