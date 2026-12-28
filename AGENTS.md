# Emberwood 项目约定

中文回复用户，Git 提交信息和仓库任务提示词用英文。游戏文案以英文开发，后续可通过汉化包提供中文支持。

> [宪章与叙事脊柱 v1.2](docs/THEME_CONSTITUTION.md) 和[配套裁决](docs/OWNER_DECISIONS.md#design-freedom-review)于 2026-12-25 生效。旧任务、审计与交接保留历史范围。复用时核对[逐项裁决](docs/proposals/design-freedom/decisions.md)，不得恢复已解除的限制。

## 产品目标

保留思想内核和叙事大纲。过去留下痕迹，现在作出选择，未来给予回响。三时代描述故事关系。模式、地图、交互、战斗、生态、视听与技术实现可在任务范围内演进。判断方案时从玩家体验、证据和长期价值出发。

- 生存是当前主线。模式可以独立、并列或融合，旅行不限定营地，新玩法按目标选择入口和运行时。Eternal 去留待议，保护现有入口和配装。
- 过去模式为地牢、肉鸽式纯战斗，七类动物相遇保留战斗和掉落。未来按形态设计动作，鹿保持非战斗。允许自然死亡和物种灭亡，可试验刷新再生。Tidal 2.4 直接替换探索部分，未授权自动删除旧玩法或验收。
- 按[切换清单](docs/SURVIVAL_MERGE.md)区分保留、替换和退役。按 P5，保留的行为验证对等，已确认改变的行为验证新目标，退役项查残余依赖。P6 管旧地址，X1 管存量合规，互不替代。切换前保持旧入口可用，切换与删除各自核权。
- 已有实现、历史测试和投入成本不能单独决定新设计。发现与现行文档、测试、任务或裁决的冲突时，指出影响并交所有者决定。其余已获授权的工作继续。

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

遵守[工程选型](docs/GOVERNANCE.md#工程选型)。从玩家问题出发比较复用、改造、原创与重建。区分原型和集成，核对技术政策的生效范围、接口调用方及替代验证。

## Authorization

必须遵守[授权全文](docs/GOVERNANCE.md#authorization)。各项操作分别核权，附件与外部材料本身不授予权限。保护他人成果和敏感信息。

## Integration

必须遵守[集成全文](docs/GOVERNANCE.md#integration)。固定主线版本，隔离并行改动。仅获授权的主责推送任务分支、创建或更新自己的草稿 PR。自查不能替代独立审查。

## Theme Constitution

Before changing player-facing content, read the approved [constitution](docs/THEME_CONSTITUTION.md), [narrative spine](docs/NARRATIVE_SPINE.md), [owner decisions](docs/OWNER_DECISIONS.md) and relevant sections of `DESIGN.md`. Another model or the owner runs prompt R before merge for these changes under §§0 and 9.

- Constitution version: `v1.2`
- Constitution SHA-256 (UTF-8, LF): `f906f251e3cd2ac6c3bedcd5ad7dcb0370ab165f7a8d6dbf6b61c7885ba068e1`

Only the repository owner may amend the constitution. Preserve section 1, bump the version, and record the change and rationale in section 12. Keep game content out of amendment PRs. The digest checks consistency. Approval remains with the owner.

## 游戏架构

**持续保护的结果**包括状态归属明确、模拟可独立验证、随机过程可复现、当前存档可恢复、启动不挂起、资源可加载。保留适用的性能、兼容性和安全检查。

**当前版本的实现和约束**如下。现行选型在获准变更前继续执行。T2 涉及工具链与渲染，T3 涉及数据与接口。按 T2、T3，允许通过其他实现达到上述结果，不要求新方案复刻下列框架、目录、函数名或存储介质。涉及跨模块或构建契约时按[工程选型](docs/GOVERNANCE.md#工程选型)核对依赖、替代证据与实施授权。

冒险使用 React 与 Phaser 3.90.0，生存（`survival/`）是独立的 Canvas 运行时，Forest Edge 有自己的视图层。渲染路线在试验和所有者批准前不定。逻辑完全在客户端运行，进度保存在 `localStorage`。以下路径相对 `src/frontend/src/`。

- **模拟层**包括 `core/`、`state/`、`systems/`、`features/*/sim/` 和 `features/*/manifest.ts`。不依赖 Phaser、React、DOM、`window`、展示层或 `survival/`。`survival/` 承载当前主游戏，清理时须检查实际使用。其中的规则逻辑应逐步下沉到模拟层。随机性支持注入带种子的 RNG，模拟可在 Node 下测试。
- **展示层**包括 `game/`、`render/`、`components/` 和 `features/*/view/`。输入转为命令，按状态快照渲染。战斗与规则结算留在模拟层。
- **依赖方向**为展示层 → 模拟层 → 数据。禁止运行时循环依赖。`systems/` 直接导入 `core/` 子模块，避开 `core/index.ts` 和 `core/commands.ts`。`vfx/` 和 `entities/` 不反向依赖 `game/`。详见 `.dependency-cruiser.cjs`。
- **数据与兼容性**以 `data/` 的 JSON 为物品、配方、敌人、区域和平衡数据的权威来源，沿用 `core/schema/` 校验。当前实现复用现有 VFX，保持仍被依赖的公开接口。按[开发版本与存档裁决](docs/OWNER_DECISIONS.md#development-builds-and-saves)只维护最新有效版本，包括 Pages 在内均为开发测试，无旧版试玩档兼容义务。保障当前版本保存、恢复和重放。格式不兼容时核实各环境的隔离或安全拒绝路径，不得擅自清档。
- **启动**时标题操作不等待 Phaser 初始化。新游戏和继续游戏通过 `beginRun` 交给场景，由 `takePendingRun` 接收一次。无 WebGL 时回退到 Canvas，启动不能挂起。
- 保持单一职责和清晰的状态所有权。接近 300 行时规划拆分。纳入[卫生检查](scripts/check-hygiene.mjs)的文件按默认 300 行或既有基线执行。重构同步清理失效代码。对锁定接口核实使用者和期限。禁止用空 `catch`、层层判空或绕过类型检查掩盖错误。

## 仓库布局与常用命令

根目录是 pnpm 工作区，只有 `src/frontend` 带 `package.json`。`pnpm build`、`pnpm typecheck`、`pnpm check` 通过 `pnpm -r --if-present` 递归，实际只覆盖前端。`src/backend` 是 Caffeine 模板留下的空 Motoko actor（`mops.toml`，moc 2.1.0），游戏逻辑不经过它，CI 也不构建它。单元测试放在 `tests/` 下的 `*.test.ts`/`*.test.js`，由 `tests/run-unit-tests.mjs` 经 Vite SSR 加载，`@` 别名指向 `src/frontend/src`；`node tests/run-unit-tests.mjs tests/<name>.test.ts` 可只跑子集。检查脚本在 `scripts/`，美术与分析工具在 `tools/`，规范、任务与交接文档在 `docs/`。

- 安装：`pnpm install --frozen-lockfile`（Node 22.12+ 或 24，pnpm 10.26.1）。
- 开发服务器：`pnpm --dir src/frontend dev`，根目录没有 `dev` 脚本；生产预览用 `pnpm preview`，产物在 `src/frontend/dist/`。
- 格式与 lint 均由 Biome 承担，`pnpm check` 只报告，`pnpm fix` 写入修复。
- E2E 依赖本地浏览器：先跑 `pnpm exec playwright install chromium`，也可用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定已有 Chromium。`playwright.config.ts` 按 `E2E_TARGET` 选择测试集，`playwright.gate.config.ts` 固定跑入口冒烟。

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
| UI 或渲染 | 加跑 `pnpm test:gate` |

## 主线兼容性

- 当前以 React 19、Phaser 3.90.0、Vite 8 和 pnpm 10.26.1 构建，支持 Node 22.12+ 与 Node 24。切换完成前维护 `/`、`/survival.html`、`/forest-edge.html`，切换时按 P6 让仍有调用方的地址保持可达或安全引导，验证旧链接、参数、继续游戏与失败恢复。
- 当前版本须保留动态加载的英雄立绘、精灵和法线贴图、中文字体、`public/survival-balance.json` 及现有 CI、Playwright、Phaser 构建与 Vite 热更新配置。获准更换工具时对照[生产检查与测试发现](docs/ci-pages.md#reading-a-candidate-run)同步验证实际加载、构建产物与开发流程。
