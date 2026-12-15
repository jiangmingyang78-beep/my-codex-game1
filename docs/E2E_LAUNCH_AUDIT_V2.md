# E2E 启动审计 V2 · 包 3a 重建版

基线 `5cd83188e9cf90802e1edba5234e20d0e4c30943` 未含本文件。本表由该版本测试和包 3a 的改动重建，无法核对原始审计的逐项分类。按文件计数，一个 spec 可含多条测试。

```sh
git grep -lE 'title\.(adventure|survival)_button' 5cd8318 -- 'tests/e2e/*.spec.ts'
```

## 迁移原则

- 只用按钮启动玩法的测试改调 `tests/e2e/launch.ts`。冒险消费 `#adventure`，保留原页面的探针、模拟时钟和存档。生存进入相对路径 `./survival.html`。
- 保留首页按钮点击、文本、可见性和资源懒加载断言。阶段 D 改首页时，按这些行为重新验收。保留林缘原链接的真实点击。
- “直接引用”仅统计基线中含旧选择器的 spec。经共享 fixture 间接启动的测试另计，不计入 92 个。
- 表中路径相对于 `tests/e2e/`。旧入口按原选择器统计。各模式的选角、存档、永恒备战、玩法断言保持原样。

## 直接引用清单

| # | 文件 | 旧入口 | 包 3a 处理 |
| ---: | --- | --- | --- |
| 1 | `adventure-export-guidance.smoke.spec.ts` | 冒险 | 冒险 helper |
| 2 | `adventure-guidance.smoke.spec.ts` | 冒险 | 冒险 helper |
| 3 | `adventure-hero-unlock-accessible.smoke.spec.ts` | 冒险 | 冒险 helper |
| 4 | `adventure-ink-rift-prompt.smoke.spec.ts` | 冒险 | 冒险 helper |
| 5 | `adventure-ink-stamp.smoke.spec.ts` | 冒险 | 冒险 helper |
| 6 | `adventure-regression.spec.ts` | 冒险、生存 | 保留跨模式进度断言，冒险 helper |
| 7 | `adventure-resin-barrel.smoke.spec.ts` | 冒险 | 冒险 helper |
| 8 | `adventure-stale-pause-save.smoke.spec.ts` | 冒险 | 冒险 helper |
| 9 | `anchor-compass.smoke.spec.ts` | 冒险 | 冒险 helper |
| 10 | `batch7-viewport.smoke.spec.ts` | 冒险 | 冒险 helper |
| 11 | `batch89-weather.smoke.spec.ts` | 生存 | 生存 helper |
| 12 | `crafting-filters.smoke.spec.ts` | 冒险 | 冒险 helper |
| 13 | `equipment-tooltip-bounds.smoke.spec.ts` | 冒险 | 冒险 helper |
| 14 | `eternal-prep-access.smoke.spec.ts` | 冒险 | 冒险 helper |
| 15 | `game-bridge.lifecycle.spec.ts` | 冒险 | 冒险 helper |
| 16 | `game.smoke.spec.ts` | 冒险、生存 | 保留两种首页点击 |
| 17 | `headless-hook.smoke.spec.ts` | 冒险 | 冒险 helper |
| 18 | `mobile-runtime.smoke.spec.ts` | 冒险 | 冒险 helper |
| 19 | `myth-equipment.smoke.spec.ts` | 生存 | 生存 helper |
| 20 | `myth-foundation.smoke.spec.ts` | 生存 | 生存 helper |
| 21 | `myth-p0.smoke.spec.ts` | 生存 | 生存 helper |
| 22 | `myth-trees.smoke.spec.ts` | 生存 | 生存 helper |
| 23 | `myth-weather.smoke.spec.ts` | 生存 | 生存 helper |
| 24 | `omen-fieldbook.smoke.spec.ts` | 生存 | 生存 helper |
| 25 | `opt-stack-snapshots.spec.ts` | 冒险 | 冒险 helper |
| 26 | `optimization-quickbar.smoke.spec.ts` | 生存 | 生存 helper |
| 27 | `portable-save.smoke.spec.ts` | 冒险 | 由 `portable-save-fixture.ts` 调用冒险 helper |
| 28 | `quality-gate.spec.ts` | 冒险 | 保留桌面与触屏入口验收 |
| 29 | `runtime-recovery.smoke.spec.ts` | 冒险 | 冒险 helper |
| 30 | `save-crash-recovery.smoke.spec.ts` | 冒险 | 保留回到标题断言，冒险 helper |
| 31 | `survival-banyan-transaction.smoke.spec.ts` | 生存 | 生存 helper |
| 32 | `survival-banyan-visit.smoke.spec.ts` | 生存 | 生存 helper |
| 33 | `survival-bread-touch-guidance.smoke.spec.ts` | 生存 | 生存 helper |
| 34 | `survival-camp-donation-receipt.smoke.spec.ts` | 生存 | 生存 helper |
| 35 | `survival-camp-entry.smoke.spec.ts` | 生存 | 生存 helper |
| 36 | `survival-camp-return.smoke.spec.ts` | 生存 | 生存 helper |
| 37 | `survival-camp-rhythm.smoke.spec.ts` | 生存 | 生存 helper |
| 38 | `survival-caravan-accessibility.smoke.spec.ts` | 生存 | 生存 helper |
| 39 | `survival-caravans.smoke.spec.ts` | 生存 | 生存 helper |
| 40 | `survival-chunk-stream.smoke.spec.ts` | 生存 | 生存 helper |
| 41 | `survival-cloudqi-weather.smoke.spec.ts` | 生存 | 生存 helper |
| 42 | `survival-context-prompts.smoke.spec.ts` | 生存 | 生存 helper |
| 43 | `survival-craft-busy.smoke.spec.ts` | 生存 | 生存 helper |
| 44 | `survival-crafting-guidance.smoke.spec.ts` | 生存 | 生存 helper |
| 45 | `survival-empty-hand.smoke.spec.ts` | 生存 | 生存 helper |
| 46 | `survival-encounter-expansion.smoke.spec.ts` | 生存 | 生存 helper |
| 47 | `survival-excavation-tools.smoke.spec.ts` | 生存 | 生存 helper |
| 48 | `survival-farming-first-steps.smoke.spec.ts` | 生存 | 生存 helper |
| 49 | `survival-field-kitchen.smoke.spec.ts` | 生存 | 生存 helper |
| 50 | `survival-fishing-craft-block.smoke.spec.ts` | 生存 | 生存 helper |
| 51 | `survival-fishing-feedback.smoke.spec.ts` | 生存 | 生存 helper |
| 52 | `survival-fishing-trade-focus.smoke.spec.ts` | 生存 | 生存 helper |
| 53 | `survival-forage-regrowth.smoke.spec.ts` | 生存 | 生存 helper |
| 54 | `survival-frontier.smoke.spec.ts` | 生存 | 生存 helper |
| 55 | `survival-frost-vein.smoke.spec.ts` | 生存 | 生存 helper |
| 56 | `survival-hearth-fuel.smoke.spec.ts` | 生存 | 生存 helper |
| 57 | `survival-helper-checks.smoke.spec.ts` | 生存 | 生存 helper |
| 58 | `survival-hud-work.smoke.spec.ts` | 生存 | 生存 helper |
| 59 | `survival-keyboard-feedback.smoke.spec.ts` | 生存 | 生存 helper |
| 60 | `survival-kodama-mist.smoke.spec.ts` | 生存 | 生存 helper |
| 61 | `survival-light2d-showcase.smoke.spec.ts` | 冒险 | 冒险 helper |
| 62 | `survival-mining-receipt.smoke.spec.ts` | 生存 | 生存 helper |
| 63 | `survival-night-visitor.smoke.spec.ts` | 生存 | 生存 helper |
| 64 | `survival-occupied-ice-rye.smoke.spec.ts` | 生存 | 生存 helper |
| 65 | `survival-plant-occupancy-inspection.smoke.spec.ts` | 生存 | 生存 helper |
| 66 | `survival-pressure.smoke.spec.ts` | 冒险、生存 | 冒险 helper，生存 helper |
| 67 | `survival-provisions.smoke.spec.ts` | 生存 | 生存 helper |
| 68 | `survival-research-keyboard.smoke.spec.ts` | 生存 | 生存 helper |
| 69 | `survival-research-table.smoke.spec.ts` | 生存 | 生存 helper |
| 70 | `survival-save-recovery.smoke.spec.ts` | 生存 | 生存 helper |
| 71 | `survival-season-events.smoke.spec.ts` | 生存 | 生存 helper |
| 72 | `survival-seed-preview.smoke.spec.ts` | 生存 | 生存 helper |
| 73 | `survival-shadowed-circle.smoke.spec.ts` | 生存 | 生存 helper |
| 74 | `survival-shivering-cue.smoke.spec.ts` | 生存 | 生存 helper |
| 75 | `survival-sleep-and-hearth.smoke.spec.ts` | 生存 | 生存 helper |
| 76 | `survival-stake-trap-cue.smoke.spec.ts` | 生存 | 生存 helper |
| 77 | `survival-storage-focus.smoke.spec.ts` | 生存 | 生存 helper |
| 78 | `survival-structure-art.smoke.spec.ts` | 生存 | 生存 helper |
| 79 | `survival-terrain-reuse.smoke.spec.ts` | 生存 | 生存 helper |
| 80 | `survival-tilled-soil-inspection.smoke.spec.ts` | 生存 | 生存 helper |
| 81 | `survival-tree-feedback.smoke.spec.ts` | 生存 | 生存 helper |
| 82 | `survival-visitor-offering-labels.smoke.spec.ts` | 生存 | 生存 helper |
| 83 | `survival-visitor-save-retry.smoke.spec.ts` | 生存 | 生存 helper |
| 84 | `survival-waystation-save-retry.smoke.spec.ts` | 生存 | 生存 helper |
| 85 | `survival-wildlife-feedback.smoke.spec.ts` | 生存 | 生存 helper |
| 86 | `survival-windbreak-rate.smoke.spec.ts` | 生存 | 生存 helper |
| 87 | `survival-world-preset-hint.smoke.spec.ts` | 生存 | 生存 helper |
| 88 | `survival-world-save-failure.smoke.spec.ts` | 生存 | 生存 helper |
| 89 | `title-lossless-portraits.smoke.spec.ts` | 冒险 | 保留按钮与肖像懒加载验收 |
| 90 | `transparency-touch.smoke.spec.ts` | 冒险、生存 | 冒险 helper，生存 helper |
| 91 | `transparency.smoke.spec.ts` | 冒险、生存 | 冒险 helper，生存 helper |
| 92 | `warm-stone-forecast.smoke.spec.ts` | 生存 | 生存 helper |

## 共享与补充覆盖

- `adventure-save-fixture.ts` 的 `adventure(page)` 只用作定位器。保留 `adventure-cold-start`、`adventure-result-keyboard`、`save-feedback` 和 `survival-feedback` 返回首页相关的 5 条断言。
- `hmr-fixture.ts`、`ink-render-fixture.ts`、`snow-night-fixture.ts` 和存档 fixture 共同使用启动 helper。浏览器内开发回归和压力脚本也消费相同的冒险片段。
- `forest-edge.smoke.spec.ts` 保留林缘入口行为。新增的 `world-transitions.smoke.spec.ts` 单独验证三旧地址、显式启动、隔离、恢复、拒绝发布、重复和错误事务。
- 复查时从 `git grep -nE 'title\.(adventure|survival)_button|adventure\(page\)' -- tests/e2e` 开始，并核对用角色、文案或链接定位的入口。新增玩法测试不应持有旧首页选择器。
