# Tool & changed files

PR #52 同步 9ede854。保留 Forest Edge 的离屏暂停、深度排序缓存、路径预览及主线形态与事务状态。七项验证和入口测试通过，触屏钓鱼复验 3/3。继续等待 GitHub 检查，保留草稿。

## PR #52 · 浏览器回归

- 基于 b18f378 修复契约面板高度，保留可见说明与无障碍关联。五个生产测试文件覆盖现用交互、文案及稳定的雾带读回。七项检查、生产包、入口 6/6 和专项 9/9 通过。原 Linux 快照与像素哈希未变，继续跟踪 PR 检查，勿合并。

## PR #52 · CI 包体修复

- 已推送整合分支并创建草稿 PR #52，尚未合并。首轮 CI 超出 gzip 预算 32,302 字节。移除 5 张与现用无损 WebP 解码像素相同的旧法线 PNG，保留动态加载的纹理和原预算。数据、英雄单测、构建、生产检查、预算与 Light2D 冒烟通过，远端结果见 PR。

## 2026-12-15 · 本地 640 项与 GitHub main 整合

- 分支 `codex/integrate-640-main` 基于 `5cd8318`。完整本地备份为 `codex/backup-640-20261215`（`bb90319`），原分支留在 `fb1729d`。未推送。
- 22 个冲突均已处理。沿用主线的 v6 存储、时间线、世界布置、预警解析和消息队列。保留本地 Forest Edge 扩展、WebP 英雄法线、交互反馈、知识系统和通用命令分发。
- 59 个动物视图沿用 `game/wildlife` 目录，导入 `../world/registerWildlifePoses`。保持显式绘制顺序。命令处理器返回 false 时不得再次执行旧钩子。
- 受检源码 ≥240 行的变更文件为 featureRegistry.ts（293）、TitleScreen.tsx（247）、iceFishingActivity.js（242）、adventureTransparency.ts、EquipmentRingRail.tsx、PortableSaveControls.tsx、toastTheme.ts（各 240）。
- 标准七项、Knip、知识系统构建与冒烟、三入口桌面与触屏、时间线和 v6 浏览器测试均已通过。1,230 项单测全部通过。详见 [AI_HANDOFF.md](AI_HANDOFF.md)。
- 尚未执行全量跨浏览器回归及远端 CI。后续可复查知识系统大包警告与现有依赖例外，保持已发布存档的读取与迁移兼容。

Codex · CI review on 0211393 · #44 → #45 → #47 → #48. Previous R11 handoff at 1f0fcba:docs/HANDOFF.md.
Codex · Stage C / pack 3a · branch `arch/pack-c-3a-transitions`, based on main 5cd8318 (#50). Previous CI record at `5cd8318:docs/HANDOFF.md`.
Counts below are lines. A star flags files at or above 240. Use `git diff --name-only -z 5cd8318 HEAD | xargs -0 wc -l` for the full inventory.

- `src/frontend/src/adapters/` launchIntent 62, enterWorld 12, liveWorld 43, worldMenu 136, worldText 42, worldSession 68.
- Adapters continued · pastAdapter 41, presentAdapter 37, futureAdapter 20, transitionCoordinator 270*, storage/world 289*.
- `main.tsx` 81, game/ui/GameUi 91, TitleScreen 242*, game/session/activeRun 91, runModeAdapter 148, game/scenes/GameScene 282*.
- `survival/` main 119, save 269*, survivalEntryFrame 101, survivalEntryLaunch 153, survivalEntryModeChange 201.
- `features/forestEdge/view/` ForestMap 132, cavernArt 105, entry 10, mapPainter 159, session 254*, useForestControls 107.
- `src/frontend/` phaser-source-build 120, tests/adventure-probes 111, adventure-regression 299*, spatial-stress 146.
- `tests/` launchIntent.test 50, phaserStreaming.test 87. E2E launch 12, adventure-save-fixture 73, hmr-fixture 25, ink-render-fixture 39, portable-save-fixture 135, snow-night-fixture 247*.
- Wind envelope and static mix trim · game/audio/survivalWind 178, tests/audio/feedbackRouting.test 67.
- 213 new or edited specs. Largest files · world-transitions 280*, portable-save 280*, survival-fishing-feedback 250*, crafting-filters 243*.
- `docs/E2E_LAUNCH_AUDIT_V2.md` 118 (reconstructed from base), `docs/handoffs/pack-c-transitions.md` 68, this file 39.

# Verified items

- Node 22.24.0, pnpm 10.26.1, Chromium. TypeScript, native, Biome, SWC, dependency checks, data, hygiene, Knip, 1,153 units, 3 tapes, build, production and bundle checks passed.
- Production entrypoints have no test hooks. Gzip total 1,521,001 B. Biggest JS 161,582 B. Unused Phaser Matter import removed from the Arcade-only build.
- Eight transition tests passed at both root and the local Pages subpath. Each pair of eras completed two round trips, including coordinate, health and inventory checks.
- Production batch 228/228 after reruns, development 16/16, smoke 8/8, touch and desktop 6/6, ink 16/16, original screenshots 2/2. See PR #51 for final results on the remaining groups.

# Unverified & known risks

- Local tests used Chromium. Check PR #51 for remote CI. No live Pages release, device testing or power-loss simulation. Autosaves require time to finish the browser lock and publication.
- No original V2 audit or translation service at this base. See the reconstructed 92-spec audit and the English-first document language dictionary.
- The existing v6 quota and fallback lock limitations still apply. Recovery offers a raw download and known good worlds. No silent legacy migration.

# Locked interfaces & constraints

- Routes are relative. Keep the homepage lightweight. Use `./?worlds` or Adventure Mode → Worlds. Preserve device progression and all three legacy entrypoints.
- Publish v6 only after a valid rendered frame. A pending ticket belongs to its transaction. Source input and lifecycle saves stay frozen during transfer.
- Each era owns its body, inventory, coordinates and renderer. Never copy an adventurer's run into the survival or forest slot.

# Next tasks

1. For stage D, use the reconstructed audit to update homepage-specific behavior tests alongside the three-button UI. Keep shared launch helpers independent.
2. Exercise long-lived storage and real mobile background/restore behavior before release.
