# Project Guidance

## User Preferences

- Use English for in-game text and Chinese when replying to the user.
- Use English for new Git commit messages.
- Use Phaser 3.90.0, keep the game fully client-side, and save progress in `localStorage`.
- Treat development playtest saves as disposable. Bump the playtest save generation for incompatible development saves. Keep release migrations for released saves.
- Reuse the existing VFX modules and preserve their public interfaces. JSON is the source of truth for items, recipes, enemies, regions, and balance data.
- Keep the code modular and give each file a clear responsibility.
- For every game source or development change, update `docs/AI_HANDOFF.md` and link to it in the reply. The standalone Markdown file is intended for upload to a web AI assistant. Start with the task, baseline commit, uncommitted changes, reproduction steps, and acceptance criteria. End with the relevant source excerpts or minimal diff, the tests performed, their results, and anything still to verify.

## Accepted Requirements

- Build the playable MVP game (gather, craft, night, save and reload) from the handoff zip
- Fully client-side Phaser 3.90.0 game inside the React frontend with localStorage saves and no backend logic
- Reuse vfx modules unchanged in interface
- Deliver architecture review findings and MVP verification checklist as markdown docs in the project and surface them briefly in the final message

## Verified Commands

- **typecheck**: `pnpm typecheck`
- **check**: `pnpm check`
- **fix**: `pnpm fix`
- **test**: `pnpm test`
- **build**: `pnpm build`
- **depcruise**: `pnpm depcruise`
- **knip**: `pnpm knip`
- **validate:data**: `pnpm validate:data`
- **check:hygiene**: `pnpm check:hygiene`

## Architecture Guardrails (项目架构铁律)

### 目录边界（硬约束）
- `src/frontend/src/core/` & `src/frontend/src/systems/`：纯模拟内核与规则系统。**严禁**导入 Phaser、React、`game/`、`components/`、DOM 或 `window`（既有技术债由 `.dependency-cruiser.cjs` 显式追踪，严禁新增违例）。核心逻辑必须支持注入 Seeded RNG 并可在 Node 下跑通单测。
- `src/frontend/src/data/`（及 `core/schemas/`）：静态配置与 Schema 校验。新增敌人/道具/地形变体优先扩展 JSON 数据表，禁止复制粘贴逻辑类。
- `src/frontend/src/game/`（`scenes/`、渲染层、UI）：薄渲染壳。只负责将玩家输入转为 Command 并读取状态快照渲染，禁止在 Scene 中写入核心战斗/规则结算公式。

### 编码红线
1. **单向依赖**：仅允许 `game -> core/systems -> data`，严禁反向依赖与新增跨系统循环引用（保留既有 `vfx/` 公开接口约定）。
2. **拒绝防御性膨胀**：禁止用层层判空或吞异常的空 `catch` 掩盖状态错误；通过 TypeScript 严格类型与单一状态所有权保证正确性。
3. **无死代码原则**：重构替换旧逻辑时同步删除旧代码、未用导出及无效注释（除 `HANDOFF.md` 明确锁定的兼容接口外不留冗余补丁）。
4. **文件体积控制**：单文件超过 300 行时先规划职责拆分，再新增功能。

### 提交前必过门禁
任何代码修改完成后，必须依次通过以下检查：
- `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`、`pnpm build`
- 涉及死代码清理时运行 `pnpm knip`；涉及渲染/交互改动时运行对应 Playwright 无头冒烟测试。

## Learnings

- Game code lives in src/frontend/src/game; core and systems are Phaser-independent under src/frontend/src/core and src/frontend/src/systems; vfx modules under src/frontend/src/vfx stay API-unchanged.
- Biome treats functions named use* as React hooks, so the inventory action is named consumeItem.
- New Game and Continue go through beginRun in session/activeRun.ts, which sets the UI to playing synchronously; GameScene attaches via takePendingRun. Title clicks must not depend on Phaser having booted.
- Headless test browsers may lack WebGL, so the renderer must fall back to canvas and boot must never hang.
- createEffects options type is inferred from JS; cast as Parameters<typeof createEffects>[1] to pass ambientAt and lightStrength.

## Dual-Tool Handoff Protocol (Codex ↔ Antigravity)
- This repository is co-developed alternately by Codex and Antigravity; never revert or overwrite changes from the other tool that just passed the build without confirmation.
- **Session Start (Pick Up Baton)**: At the start of a new session, read `AGENTS.md` and `docs/HANDOFF.md` first (plus `git log -n 3 --stat` if Git is present); do not aimlessly read the entire repository or `survival.html`.
- **Session End (Pass Baton)**: After completing a milestone and passing `pnpm typecheck && pnpm fix && pnpm build`, overwrite `docs/HANDOFF.md` (keeping total length within 60 lines) using the following format:
  1. **Tool & Changed Files**: List added/modified files and their current line counts (flagging warning files ≥ 240 lines).
  2. **Verified Items**: List passing build/type checks and tested features.
  3. **Unverified & Known Risks**: Clearly mark parts that only passed compilation and have not yet been playtested in-game (e.g., coordinates, collisions, game feel).
  4. **Locked Interfaces & Constraints**: Export signatures or in-memory `WeakMap` conventions introduced in this turn that the next turn must not break.
  5. **Next Turn Tasks**: State the 1–2 most direct next goals.
