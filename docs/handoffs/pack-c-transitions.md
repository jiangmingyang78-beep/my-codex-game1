# 阶段 C · 包 3a · 三时代转场

基线为 main 的 5cd83188e9cf90802e1edba5234e20d0e4c30943，含包 2b（#50）。分支为 `arch/pack-c-3a-transitions`，使用独立 worktree。未改时间线规则、设备解锁、旧存档键、门禁阈值或截图基线。

## 体验入口

首页保留原先的三个入口。在 Adventure Mode 选角页打开 Worlds，或从站点目录访问 `./?worlds`。新世界从现在的营地开始。选择已解锁的英雄后点 Past，或点 Future · Deer。两边均用 Return to present 回营地。一个世界只有一个冒险分片，首次选择的英雄随该分片保留。

| 意图 | 入口 | 行为 |
| --- | --- | --- |
| new_world | `./?launch=new_world` | 分配 128 位随机 ID，首帧校验及首次清单发布后记为最近世界。创建中刷新复用当前历史项的 ID，忽略外部指定的旧 ID。 |
| continue | `./?launch=continue` | 处理遗留事务，再按已发布的分片、形态和坐标进入。可携带 worldId。Worlds 在没有有效档时禁用继续。 |
| direct_legacy | `./`、`./survival.html`、`./forest-edge.html` | 原首页、独立生存与独立林缘存档。用 `./#adventure` 或 `./?launch=direct_legacy&mode=adventure` 直接打开选角，保留旧导入导出。 |
| eternal | `./?launch=eternal` | 打开既有永恒备战，成绩仍使用设备进度。原选角页的 Eternal Mode 仍可选英雄。 |

地址以当前页面目录为基准。仓库没有通用翻译服务，新增文案由 `adapters/worldText.ts` 按 HTML 的 lang 选择，缺省英文，支持中文。仅显式进入世界功能才动态加载协调器。

## 运行协议

1. 准备时冻结输入、模拟及页面挂起保存，清理生存按键和手势，等待已排队写入，保存源分片当前快照。
2. 从目标自己的分片读取或首次创建目标。校验形态后调用包 2b 的 transfer 写入非活动槽。只在 staged 后携带 worldId、txId、ticket、expectedRev 跨页导航。
3. 目标调用 target 只读预览。生存使用现有 Canvas 绘制，冒险使用 Phaser POST_RENDER，未来使用林缘原画布并绘制鹿。校验画布、形态、坐标和生命值，冻结期间禁止模拟推进及旧槽落盘。
4. 确认成功、复读清单后才开放输入和保存，并移除地址中的事务参数。旧地址重放读取回执。中途刷新目标可重新预览，普通继续取消未发布候选；首帧失败回滚，恢复入口可重开上次检查点。

每个页面独立打开 v6 会话，旧入口不迁移。三种身体使用各自原生序列化，物品、背包和生命值不跨页传递。回到缓存页面时重新读取清单。损坏时 Recover saves 提供原始数据下载和其他有效世界选择，不自动改写损坏数据。

## E2E 启动审计

基线树及可检索历史中未找到原版审计。已在 `docs/E2E_LAUNCH_AUDIT_V2.md` 标明来源并重建逐项清单。用以下命令复核 92 个直接引用旧按钮的 spec，并另查共享 fixture、嵌入式回归脚本和林缘链接。

```sh
git grep -lE 'title\.(adventure|survival)_button' 5cd8318 -- 'tests/e2e/*.spec.ts'
```

| 基线分类 | 文件数 |
| --- | ---: |
| 仅生存按钮 | 65 |
| 仅冒险按钮 | 22 |
| 两者都有 | 5 |

- `game.smoke`、`quality-gate`、`title-lossless-portraits.smoke` 保留首页点击、入口加载与肖像延迟加载覆盖。林缘首页链接仍在 `forest-edge.smoke` 实测。
- `adventure-regression` 保留跨模式进度断言，`save-crash-recovery.smoke` 保留回到标题的可见性断言。旧冒险定位器仅用于界面断言。
- 启动操作集中到 `tests/e2e/launch.ts`。冒险使用可消费的 URL 片段，保留同页的时钟、探针和内存。生存直达原页面。部分测试仍需先访问同源页面构造或检查存档。
- `portable-save-fixture.ts` 和 `src/frontend/tests/adventure-probes.js` 承接过长脚本中的辅助函数。所有旧断言和测试保留。新增 `world-transitions.smoke.spec.ts` 单独覆盖旧入口、世界事务及隔离。

## 构建与回滚

原始构建接入 v6 后超出包体上限。游戏显式启用 Arcade，未引用 Matter。构建插件按 Phaser 3.90.0 的实际入口剔除未使用的 Matter 导入，保留 Arcade、WebGL、Canvas 和现有流式上传补丁。若未来启用 Matter，先恢复该导入并重新检查包体预算。

回滚本包代码即可回到旧入口。保留 v6 数据供后续恢复。浏览器存储被清理或配额不足时无法保证持久化，恢复下载只保留现存字节。未验证真实断电。

## 验收记录

使用 Node 22.24.0、pnpm 10.26.1、Playwright 1.58.2 和 Chromium。本地回归使用 Vite 服务。[PR #51](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/51) 以 main 为目标，未合并或发布 Pages。

- `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm knip`、`pnpm check:swc`、`pnpm typecheck:native`、`pnpm depcruise:budget` 均通过。依赖预算 0 错误、0 警告。
- `node tests/run-unit-tests.mjs` 通过 1,153/1,153。并发下流场性能单测有一次最慢值 3.753 ms，降低负载后全量通过。`pnpm check:tapes` 三条黄金录像重放通过，总时长从并发的 1,053.61 ms 降至 522.59 ms，原预算 1,000 ms。
- `pnpm build`、`pnpm check:production`、`pnpm check:bundle` 均通过。三个入口完整，无测试钩子。gzip 总量 1,521,001 B，预算 1,540,000 B，最大 JS 161,582 B。
- `VITE_BASE_PATH=/my-codex-game1/` 构建并按该目录预览，用带尾斜杠的 E2E_BASE_URL 运行 `pnpm exec playwright test world-transitions`，8/8 通过。原生三入口刷新、Gale 与鹿各往返两轮、源页准备期间的挂起和输入冻结、目标中断刷新、重复回执、错票、损坏、配额、首帧失败和永恒备战均有断言。
- 回归使用受伤的营地角色（3 HP、13 木材）、Gale（8 HP、有铁屑和木炭）与鹿（4 HP、2 木材、3 食物）。逐次核对原生分片，验证移动后的坐标、各自的背包和血量、8 张唯一转场回执、旧存档键无写入。营地初始伤势、位置偏移与库存由测试预置，冒险及未来通过键盘移动。
- 截图环境差异可用独立的 FONTCONFIG_FILE 复现。Debian 13 默认禁用子像素渲染，文字边缘分别相差 74 和 61 像素。先包含系统 `10-sub-pixel-rgb.conf`，再包含 `/etc/fonts/fonts.conf`，以 `E2E_TARGET=visual-snapshots pnpm exec playwright test --update-snapshots=none` 通过两张原始基线。未改系统或仓库字体配置。

## PR 复验

- 根路径转场 8/8。触控与桌面 6/6，烟测 8/8，开发回归 16/16，水墨专项 16/16，雪夜专项 25/25。生产首批并发 212/228。按原断言、原时限重跑涉及的 11 个 spec，按测试名去重核对后 228/228。
- 共享启动函数涉及的另一批 339 项按文件、行号与测试名核对。中断后从当前 spec 重跑，补跑清单中的冒险备份导出。最终结果见 PR 描述及该提交的 Actions。
- 开发服的热更新、水墨和雪夜专项需设置 `VITE_EXPOSE_TEST_HOOKS=true`，按需选择 `E2E_TARGET=hmr`、`ink` 或 `snow-night`。生产包保持关闭。开发冒险脚本在导航前扩大资源计时缓冲区，使探针能定位实际加载的 Vite 模块，保留 5 秒等待上限。
- 雪夜测试检测到音频改造后风声包络与生存音量系数合并。将 0.82 固定系数移到独立的 GainNode，保留环境总线路由、0.11 和 0.033 的包络及最终输出。新增单测核对链路、系数和遮蔽后的输出。
