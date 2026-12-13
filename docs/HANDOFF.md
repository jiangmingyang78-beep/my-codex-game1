# Tool & Changed Files

Codex · 同步 #27 界面和会话优化。上层基线 `2a79209d`，源码相对 `src/frontend/src/`。

- `game/session/fieldJournal.ts` 119 行。
- `game/ui/BoonSelectOverlay.tsx` 106 行。
- `game/ui/EquipmentRingRail.tsx` 230 行。
- `game/ui/EternalPrepPanel.tsx` 252 行（达到 240 行警戒线）。
- `game/ui/FeedbackSettings.tsx` 108 行。
- `game/ui/PauseMenu.tsx` 100 行。
- `game/ui/PixelButton.tsx` 53 行。
- `game/ui/QuickSlots.tsx` 202 行。
- `game/ui/RecipeCard.tsx` 184 行。
- `game/ui/SeasonsDiorama.tsx` 217 行。
- `game/ui/TitleScreen.tsx` 238 行。
- `game/ui/ToastManager.ts` 317 行（达到 240 行警戒线）。
- `game/ui/TouchControls.tsx` 128 行。
- `game/ui/seasons/seasonsProps.ts` 149 行。
- `game/ui/seasons/seasonsScene.ts` 215 行。
- `game/ui/seasons/seasonsWeather.ts` 247 行（达到 240 行警戒线）。
- `game/ui/store.ts` 221 行。
- `game/ui/titleInfo.ts` 130 行。
- `game/ui/toastBridge.ts` 134 行。
- `tests/toastSnapshot.test.ts` 27 行。
- `docs/HANDOFF.md` 44 行。

# Verified Items

- 上层和本层改动仅在交接文档重叠。保留本层原提交 `fa6b32b7` 的源文件与测试。
- 原分支记录的验证结果为 提示快照和延迟关闭通过隔离验证，连续 10,000 条提示最多保留 4 个定时器。

# Unverified & Known Risks

- 同步后由 GitHub 复验 Windows P95、配对性能、生产版 E2E 与截图。ToastManager.ts 沿用既有 317 行，本次未增加行数。

# Locked Interfaces & Constraints

- 保留特质订阅、键盘和焦点行为。
- 保留 #31 的输入、寻路和视野修复，沿用 Windows 0.472880 ms 和成对比较 5% 预算。

# Next Turn Tasks

1. 核对本层全部检查后再合入主干，确认对应的 Pages 部署。
2. 核对 #28 相对本层的变更和复验结果。
