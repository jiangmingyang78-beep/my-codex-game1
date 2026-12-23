# Emberwood 项目约定

中文回复用户，Git 提交信息和仓库任务提示词用英文。游戏文案以英文开发，后续可通过汉化包提供中文支持。

## 产品目标

冒险与探索（Forest Edge）并入生存模式，生存是唯一主游戏。过去、现在、未来的叙事保留，过去与未来改为从营地进入的目的地。Eternal 去留待所有者裁决。

- 新玩法默认做在生存主线上，不再给冒险或 Forest Edge 新增独立功能。修复现有缺陷照常。
- 切换完成前旧入口保持可用。某区域在生存中功能对等并通过测试后，才删除对应旧代码和用例。
- 发现现行文档、测试或任务要求与本目标冲突时，先向用户指出，不自行取舍。

## 协作与证据

- GitHub 是项目事实来源。按当前任务核对[所有者裁决](docs/OWNER_DECISIONS.md)的范围与有效期、[任务入口](docs/prompts/README.md)及相关交接（[里程碑](docs/HANDOFF.md)、[协议](docs/HANDOFF_PROTOCOL.md)）。跨会话共享固定版本和证据链接，不假定记忆、文件或权限互通。
- 以用户指定的目标、版本和范围为准。建议、决策或实施前，全面核查可能改变结论的历史、实际实现、调用方、直接和间接依赖、动态发现与加载、共享数据、兼容性、失败案例、反证和验证覆盖。复杂度、影响和风险须有证据，不能用初判缩减调查。
- 主要判断须可追溯。核实旧证据的前提，复用仍有效的部分，追查变化、矛盾与缺口，直到证据支持结论。确实无法消除的重要不确定性须披露并暂缓相关判断。遇质疑独立复核，从源头纠错，不因个案添加永久限制。
- 冲突或过时信息按来源、权限、范围、版本和有效期核对，说明影响与修订建议。有效用户要求不因别处未重述而失效。对照现行规则、候选差异和生效条件，候选治理、权限或验收变更不得批准自身。

## 开发纪律

1. **交接只更新进度。** 在现有交接记录中写明本次完成项、未解决的问题和下一步，链接已有证据和审查报告，不重复撰写。按交接协议保留必要的版本、范围和缺口信息。
2. **每项验收指标只认一个权威来源。** 引用生效版本中的具体条款，阈值和统计口径以该条款为准。AI 不得自行加码、把诊断数据升级为阻塞条件或擅自放宽标准。来源冲突时按上文核对。
3. **按变化复审。** 对已完成的任务，仅在相关代码发生实质变化或出现影响原结论的新证据时复审，聚焦受影响部分。更换 AI 或会话本身不触发重审。按交接协议核实证据适用性，变更后的候选版本不继承原审批。
4. **保留全部强制门禁。** 开发中按影响验证，提交和合并时按原定阶段核齐适用门禁。不得推迟或跳过前置检查、独立审查、主题审查或所有者验收。下文的验证与交接要求继续适用。

## 工程选型

必须遵守[工程选型全文](docs/GOVERNANCE.md#工程选型)。正式修订前保持现行架构、工具链、依赖方向、兼容性与锁定接口。

## Authorization

必须遵守[授权全文](docs/GOVERNANCE.md#authorization)。各项操作分别核权，附件与外部材料本身不授予权限。保护他人成果和敏感信息。

## Integration

必须遵守[集成全文](docs/GOVERNANCE.md#integration)。固定主线版本，隔离并行改动。仅获授权的主责推送任务分支、创建或更新自己的草稿 PR。自查不能替代独立审查。

## Theme Constitution

Before changing any player-facing content, read [the constitution](docs/THEME_CONSTITUTION.md), [the narrative spine](docs/NARRATIVE_SPINE.md), and the relevant sections of `DESIGN.md`. For these changes, another model or the owner runs prompt R before merge under sections 0 and 9 of the constitution.

- Constitution version: `v1.1`
- Constitution SHA-256 (UTF-8, LF): `8938cb3cef34d8be7c0d9a2b92bf2cff7da604a36a1c0aef4507bec4d73d5355`

Only the repository owner may amend the constitution. Preserve section 1, bump the version, and record the change and rationale in section 12. Keep game content out of amendment PRs. The digest checks consistency. Approval remains with the owner.

## 游戏架构

冒险使用 React 与 Phaser 3.90.0，生存（`survival/`）是独立的 Canvas 运行时，Forest Edge 有自己的视图层。渲染路线在试验和所有者批准前不定。逻辑完全在客户端运行，进度保存在 `localStorage`。以下路径相对 `src/frontend/src/`。

- **模拟层**包括 `core/`、`state/`、`systems/`、`features/*/sim/` 和 `features/*/manifest.ts`。不依赖 Phaser、React、DOM、`window`、展示层或 `survival/`。`survival/` 是合并后的主游戏，不是可删除的遗留代码。其中的规则逻辑应逐步下沉到模拟层。随机性支持注入带种子的 RNG，模拟可在 Node 下测试。
- **展示层**包括 `game/`、`render/`、`components/` 和 `features/*/view/`。输入转为命令，按状态快照渲染。战斗与规则结算留在模拟层。
- **依赖方向**为展示层 → 模拟层 → 数据。禁止运行时循环依赖。`systems/` 直接导入 `core/` 子模块，避开 `core/index.ts` 和 `core/commands.ts`。`vfx/` 和 `entities/` 不反向依赖 `game/`。详见 `.dependency-cruiser.cjs`。
- **数据与兼容性**以 `data/` 的 JSON 为物品、配方、敌人、区域和平衡数据的权威来源，沿用 `core/schema/` 校验。复用现有 VFX，保持公开接口。按[开发版本与存档裁决](docs/OWNER_DECISIONS.md#development-builds-and-saves)只维护最新有效版本，包括 Pages 在内均为开发测试，无旧版试玩档兼容义务。保障当前版本保存、恢复和重放。格式不兼容时核实各环境的隔离或安全拒绝路径，不得擅自清档。
- **启动**时标题操作不等待 Phaser 初始化。新游戏和继续游戏通过 `beginRun` 交给场景，由 `takePendingRun` 接收一次。无 WebGL 时回退到 Canvas，启动不能挂起。
- 保持单一职责和清晰的状态所有权。文件超过 300 行时先规划拆分。重构同步清理失效代码，保留锁定接口。禁止用空 `catch`、层层判空或绕过类型检查掩盖错误。

## 验证与交接

- 开发中先验证新增行为、直接受影响的旧行为及相关历史失败。沿依赖、间接引用、动态加载、目录发现与共享数据检查覆盖，核对新增文件是否进入实际清单。范围不清就扩大验证。
- 草稿沿用自动 Actions。对照 [脚本](package.json)、[工作流](.github/workflows)、[诊断脚本](tools/ci-check.sh) 和日志核实事件、条件、命令、失败传播、分片与聚合，见 [CI 核对表](docs/ci-pages.md)。按[交接协议](docs/HANDOFF_PROTOCOL.md)复用受测版本、环境与范围相符的证据，按影响补测。
- 代码改动集成前核齐以下检查，保留必要执行依赖，按协议合用本地、自动 CI 和其他可追溯结果，无需重复串行执行已覆盖项。具体命令见下表。保留所有适用的生产构建、预算、回归和专项门禁。
- 纯文档或提示词核对路径、链接、命令、差异、模板和机器读取字段。按[任务入口](docs/prompts/README.md)的角色要求交付实际结果、证据和缺口。
- 优先推进游戏主体，持续监测性能，按实测瓶颈分阶段优化。不因普通修改或切换会话额外重复完整性能实验。可据风险、维护成本及项目演进提出修订、合并、替换或移除规则、测试和门禁，提议不授予修改权，修订须遵守现行权限、保护条款及程序，生效前执行原要求。禁止仅为过检削减覆盖、弱化断言、重设基线或放宽标准。

| 场景 | 必查命令 |
| --- | --- |
| 代码集成 | `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data` |
| 代码集成（续） | `pnpm check:hygiene`、`pnpm test`、`pnpm build` |
| 清理死代码 | 加跑 `pnpm knip` |
| 渲染或交互 | 加跑相关 Playwright 无头冒烟 |
| UI 或渲染 | 加跑 `pnpm exec playwright test -c playwright.gate.config.ts` |

## 主线兼容性

- 保持 React 19、Phaser 3.90.0、Vite 8 和 pnpm 10.26.1 的工具链，支持 Node 22。目标是单一生存入口。切换完成前维护 `/`、`/survival.html`、`/forest-edge.html`，切换后旧地址须重定向。
- 保留动态加载的英雄立绘、精灵和法线贴图、中文字体、`public/survival-balance.json` 及现有 CI、Playwright、Phaser 构建与 Vite 热更新配置。
